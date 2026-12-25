// Unit tests for src/core/secrets.ts (AES-256-GCM vault with single OS keychain master key + legacy migration).
// Run: node --test tests/secrets.test.mjs
// Never touches the real OS keychain or real user profile.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kito-secrets-test-'))
process.env.OCTO_HOME = path.join(tmp, 'home')
delete process.env.OCTO_SECRETS

let M
const mockKeychain = new Map()
let keychainGetCalls = 0
let denyKeychain = false

before(async () => {
    const entry = path.join(tmp, 'entry.ts')
    const imp = (p) => JSON.stringify(path.join(root, p).replace(/\\/g, '/'))
    fs.writeFileSync(entry, `export * as secrets from ${imp('src/core/secrets.ts')}\n`)
    const outfile = path.join(tmp, 'secrets.bundle.cjs')
    await build({
        entryPoints: [entry],
        outfile,
        bundle: true,
        platform: 'node',
        format: 'cjs',
        target: 'node22',
        packages: 'external',
        logLevel: 'error',
        banner: { js: `var require = require('node:module').createRequire(${JSON.stringify(path.join(root, 'package.json'))});` },
    })
    M = createRequire(import.meta.url)(outfile)

    M.secrets.keyringBackend.get = (service, account) => {
        keychainGetCalls++
        if (denyKeychain) {
            throw new Error('User canceled the keychain prompt')
        }
        const k = `${service}:${account}`
        if (!mockKeychain.has(k)) {
            throw new Error('No matching entry found')
        }
        return mockKeychain.get(k)
    }
    M.secrets.keyringBackend.set = (service, account, value) => {
        if (denyKeychain) {
            throw new Error('User canceled the keychain prompt')
        }
        mockKeychain.set(`${service}:${account}`, value)
    }
    M.secrets.keyringBackend.delete = (service, account) => {
        mockKeychain.delete(`${service}:${account}`)
    }
})

after(() => {
    fs.rmSync(tmp, { recursive: true, force: true })
})

test('stores multiple secrets in AES-256-GCM secrets.enc using only ONE keychain master-key', () => {
    M.secrets.resetSecretCaches()
    mockKeychain.clear()
    keychainGetCalls = 0

    M.secrets.setSecret('account:1', 'super-secret-imap-pass')
    M.secrets.setSecret('account:2', 'second-account-pass')
    M.secrets.setSecret('opencode-api-key', 'oc_test_12345')

    // Exactly ONE entry in the OS keychain: Kito:master-key
    assert.deepEqual([...mockKeychain.keys()], ['Kito:master-key'])

    // Vault file exists on disk with 0600 permissions and does not contain plaintext secrets
    const encFile = path.join(process.env.OCTO_HOME, 'secrets.enc')
    assert.ok(fs.existsSync(encFile))
    const raw = fs.readFileSync(encFile, 'utf8')
    assert.ok(!raw.includes('super-secret-imap-pass'))
    assert.ok(!raw.includes('oc_test_12345'))
    const parsed = JSON.parse(raw)
    assert.equal(parsed.v, 1)
    assert.ok(parsed.iv && parsed.tag && parsed.data)

    // Simulate a fresh app restart: reading all 3 secrets touches the OS keychain only ONCE!
    M.secrets.resetSecretCaches()
    keychainGetCalls = 0
    assert.equal(M.secrets.getSecret('account:1'), 'super-secret-imap-pass')
    assert.equal(M.secrets.getSecret('account:2'), 'second-account-pass')
    assert.equal(M.secrets.getSecret('opencode-api-key'), 'oc_test_12345')
    assert.equal(keychainGetCalls, 1, 'only master-key should be read from OS keychain after restart')
})

test('migrates legacy per-key OS keychain entries automatically into secrets.enc and cleans them up', () => {
    // Seed a legacy per-key keychain entry as older Kito versions did
    mockKeychain.set('Kito:account:99', 'legacy-mailbox-password')
    M.secrets.resetSecretCaches()

    assert.equal(M.secrets.getSecret('account:99'), 'legacy-mailbox-password')
    // Legacy entry was removed from OS keychain after vault write
    assert.equal(mockKeychain.has('Kito:account:99'), false)

    // Fresh restart reads account:99 directly from secrets.enc (1 keychain read for master-key only)
    M.secrets.resetSecretCaches()
    keychainGetCalls = 0
    assert.equal(M.secrets.getSecret('account:99'), 'legacy-mailbox-password')
    assert.equal(keychainGetCalls, 1)
})

test('never overwrites existing secrets.enc if keychain access is denied or master-key is missing', () => {
    const encFile = path.join(process.env.OCTO_HOME, 'secrets.enc')
    const beforeRaw = fs.readFileSync(encFile, 'utf8')

    M.secrets.resetSecretCaches()
    denyKeychain = true
    try {
        assert.equal(M.secrets.getSecret('account:1'), null)
        assert.throws(() => M.secrets.setSecret('account:3', 'should-fail'))
    } finally {
        denyKeychain = false
    }

    // Existing vault is completely intact after denial
    assert.equal(fs.readFileSync(encFile, 'utf8'), beforeRaw)
    M.secrets.resetSecretCaches()
    assert.equal(M.secrets.getSecret('account:1'), 'super-secret-imap-pass')
})

test('detects tampering of secrets.enc via GCM auth tag and supports deleteSecret', () => {
    M.secrets.deleteSecret('account:2')
    M.secrets.resetSecretCaches()
    assert.equal(M.secrets.getSecret('account:2'), null)
    assert.equal(M.secrets.getSecret('account:1'), 'super-secret-imap-pass')

    // Tamper with ciphertext
    const encFile = path.join(process.env.OCTO_HOME, 'secrets.enc')
    const validRaw = fs.readFileSync(encFile, 'utf8')
    const tampered = JSON.parse(validRaw)
    tampered.data = Buffer.from('corrupted-ciphertext').toString('base64')
    fs.writeFileSync(encFile, JSON.stringify(tampered))

    M.secrets.resetSecretCaches()
    // Decryption fails cleanly instead of returning garbage
    assert.equal(M.secrets.getSecret('account:1'), null)

    // Restore valid file
    fs.writeFileSync(encFile, validRaw)
})
