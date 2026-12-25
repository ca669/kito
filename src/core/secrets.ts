// Credentials live in an AES-256-GCM encrypted vault (`secrets.enc`, mode 0600) whose single
// 256-bit master key is stored in the OS secret store (macOS Keychain, Windows Credential Manager,
// Linux Secret Service). Using ONE master key instead of one keychain item per account/token means
// macOS prompts at most once after ad-hoc signed updates instead of once per credential, while
// keeping every secret encrypted at rest. Legacy per-key OS keychain entries are migrated into
// `secrets.enc` automatically on first read and cleaned up after the vault is safely written.
//
// Linux machines without a Secret Service (servers, minimal desktops) fall back to a private file
// readable only by the owner. Test/demo profiles never touch real credentials:
// OCTO_SECRETS=memory keeps them in-process, OCTO_SECRETS=file keeps them in <data dir>/secrets.dev.json.
// A home server (systemd/Docker, no desktop session) sets OCTO_SECRETS=server: always the private file.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { Entry } from '@napi-rs/keyring'
import { t } from '../shared/i18n'
import { dataDir } from './paths'

const SERVICE = 'Kito'
const MASTER_KEY_ACCOUNT = 'master-key'
const VAULT_VERSION = 1

export interface KeyringBackend {
    get(service: string, account: string): string | null
    set(service: string, account: string, value: string): void
    delete(service: string, account: string): void
}

/** OS keyring adapter. Replaceable in unit tests so real OS keychains are never touched. */
export const keyringBackend: KeyringBackend = {
    get(service, account) {
        return new Entry(service, account).getPassword() ?? null
    },
    set(service, account, value) {
        new Entry(service, account).setPassword(value)
    },
    delete(service, account) {
        new Entry(service, account).deletePassword()
    },
}

const memory = new Map<string, string>()
const vaultMap = new Map<string, string>()
const legacyChecked = new Set<string>()
let masterKeyCache: Buffer | null = null
let fileFallback = false
/** mtime of the plaintext secrets file when it was last read (-1 = never) */
let loadedMtime = -1
/** mtime of secrets.enc when it was last read (-1 = never) */
let loadedVaultMtime = -1

const mode = () => process.env.OCTO_SECRETS
const usesFile = () => mode() === 'file' || mode() === 'server' || fileFallback
const filePath = () => path.join(dataDir(), mode() === 'file' ? 'secrets.dev.json' : 'secrets.json')
const vaultPath = () => path.join(dataDir(), 'secrets.enc')

/** Reset in-memory caches (for tests simulating a fresh process / restart). */
export function resetSecretCaches(): void {
    memory.clear()
    vaultMap.clear()
    legacyChecked.clear()
    masterKeyCache = null
    fileFallback = false
    loadedMtime = -1
    loadedVaultMtime = -1
}

function isNotFoundError(e: unknown): boolean {
    const msg = (e as Error)?.message || String(e)
    return /no (matching )?entry|not found|errSecItemNotFound|-25300|cannot find|element not found/i.test(msg)
}

function writeAtomicPrivate(target: string, content: string): void {
    fs.mkdirSync(path.dirname(target), { recursive: true })
    const tmp = `${target}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`
    fs.writeFileSync(tmp, content, { mode: 0o600 })
    fs.renameSync(tmp, target)
}

function loadFile(): void {
    let mtime = 0
    try {
        mtime = fs.statSync(filePath()).mtimeMs
    } catch {
        /* no file yet */
    }
    if (mtime === loadedMtime) {
        return
    }
    loadedMtime = mtime
    memory.clear()
    try {
        for (const [k, v] of Object.entries(JSON.parse(fs.readFileSync(filePath(), 'utf8')) as Record<string, string>)) {
            memory.set(k, v)
        }
    } catch {
        /* first use */
    }
}

function persistFile(): void {
    if (!usesFile()) {
        return
    }
    writeAtomicPrivate(filePath(), JSON.stringify(Object.fromEntries(memory), null, 1))
    loadedMtime = fs.statSync(filePath()).mtimeMs
}

/** Linux without a running Secret Service: remember that and use the private file from now on. */
function switchToFile(e: unknown): void {
    if (process.platform !== 'linux') {
        throw e
    }
    if (!fileFallback) {
        fileFallback = true
        loadedMtime = -1
        console.warn(`[secrets] No Secret Service (${(e as Error).message}) — storing passwords in ${filePath()} (owner-only).`)
    }
    loadFile()
}

function getMasterKey(createIfMissing: boolean): Buffer | null {
    if (masterKeyCache) {
        return masterKeyCache
    }
    let raw: string | null = null
    try {
        raw = keyringBackend.get(SERVICE, MASTER_KEY_ACCOUNT)
    } catch (e) {
        if (!isNotFoundError(e)) {
            throw e
        }
        raw = null
    }
    if (raw) {
        const buf = Buffer.from(raw, 'base64')
        if (buf.length === 32) {
            masterKeyCache = buf
            return buf
        }
        throw new Error('Stored Kito master key is corrupted.')
    }
    // Never overwrite an existing encrypted vault with a brand-new key if the master key is missing.
    if (fs.existsSync(vaultPath())) {
        throw new Error('Kito master key is missing from the OS keychain while secrets.enc exists.')
    }
    if (!createIfMissing) {
        return null
    }
    const fresh = crypto.randomBytes(32)
    keyringBackend.set(SERVICE, MASTER_KEY_ACCOUNT, fresh.toString('base64'))
    masterKeyCache = fresh
    return fresh
}

interface EncryptedVaultPayload {
    v: number
    iv: string
    tag: string
    data: string
}

function encryptVault(entries: Map<string, string>, key: Buffer): string {
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv)
    const plaintext = Buffer.from(JSON.stringify(Object.fromEntries(entries)), 'utf8')
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()])
    const tag = cipher.getAuthTag()
    const payload: EncryptedVaultPayload = {
        v: VAULT_VERSION,
        iv: iv.toString('base64'),
        tag: tag.toString('base64'),
        data: encrypted.toString('base64'),
    }
    return JSON.stringify(payload)
}

function decryptVault(raw: string, key: Buffer): Record<string, string> {
    const parsed = JSON.parse(raw) as EncryptedVaultPayload
    if (!parsed || parsed.v !== VAULT_VERSION || !parsed.iv || !parsed.tag || !parsed.data) {
        throw new Error('Invalid secrets vault format.')
    }
    const iv = Buffer.from(parsed.iv, 'base64')
    const tag = Buffer.from(parsed.tag, 'base64')
    const data = Buffer.from(parsed.data, 'base64')
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv)
    decipher.setAuthTag(tag)
    const plain = Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
    const obj = JSON.parse(plain) as Record<string, string>
    return obj && typeof obj === 'object' ? obj : {}
}

function loadVault(): void {
    const target = vaultPath()
    let mtime = 0
    try {
        mtime = fs.statSync(target).mtimeMs
    } catch {
        /* no vault file yet */
    }
    if (mtime === loadedVaultMtime) {
        return
    }
    if (mtime === 0) {
        vaultMap.clear()
        loadedVaultMtime = 0
        return
    }
    const key = getMasterKey(false)
    if (!key) {
        throw new Error('Kito master key is missing from the OS keychain while secrets.enc exists.')
    }
    const decoded = decryptVault(fs.readFileSync(target, 'utf8'), key)
    vaultMap.clear()
    for (const [k, v] of Object.entries(decoded)) {
        vaultMap.set(k, v)
    }
    loadedVaultMtime = mtime
}

function persistVault(key: Buffer): void {
    const target = vaultPath()
    writeAtomicPrivate(target, encryptVault(vaultMap, key))
    loadedVaultMtime = fs.statSync(target).mtimeMs
}

function cleanupLegacyKey(key: string): void {
    if (key === MASTER_KEY_ACCOUNT) {
        return
    }
    try {
        keyringBackend.delete(SERVICE, key)
    } catch {
        /* legacy entry did not exist or could not be removed */
    }
}

/** Where secrets are kept, phrased to follow "Passwords are stored …" ("przechowywane …") in UI messages. */
export function secretStoreName(): string {
    if (mode() === 'memory' || mode() === 'file') {
        return t('in the test profile')
    }
    if (mode() === 'server') {
        return t('on the home server, in a file only its owner can read')
    }
    if (fileFallback) {
        return t('in a file only you can read')
    }
    if (process.platform === 'win32') {
        return t('in Windows Credential Manager')
    }
    if (process.platform === 'darwin') {
        return t('in the macOS Keychain')
    }
    return t('in the system password store (GNOME Keyring / KWallet)')
}

export function setSecret(key: string, value: string): void {
    if (mode() === 'memory') {
        memory.set(key, value)
        return
    }
    if (!usesFile()) {
        try {
            const master = getMasterKey(true)!
            loadVault()
            vaultMap.set(key, value)
            persistVault(master)
            legacyChecked.add(key)
            cleanupLegacyKey(key)
            return
        } catch (e) {
            switchToFile(e)
        }
    }
    loadFile()
    memory.set(key, value)
    persistFile()
}

export function getSecret(key: string): string | null {
    if (mode() === 'memory') {
        return memory.get(key) ?? null
    }
    if (!usesFile()) {
        try {
            loadVault()
            if (vaultMap.has(key)) {
                return vaultMap.get(key) ?? null
            }
            if (!legacyChecked.has(key)) {
                legacyChecked.add(key)
                let legacyVal: string | null = null
                try {
                    legacyVal = keyringBackend.get(SERVICE, key)
                } catch (e) {
                    if (!isNotFoundError(e)) {
                        throw e
                    }
                }
                if (legacyVal != null) {
                    const master = getMasterKey(true)!
                    vaultMap.set(key, legacyVal)
                    persistVault(master)
                    cleanupLegacyKey(key)
                    return legacyVal
                }
            }
            return null
        } catch (e) {
            if (process.platform !== 'linux' || isNotFoundError(e)) {
                return null
            }
            switchToFile(e)
        }
    }
    loadFile()
    return memory.get(key) ?? null
}

export function deleteSecret(key: string): void {
    if (mode() === 'memory') {
        memory.delete(key)
        return
    }
    if (!usesFile()) {
        try {
            loadVault()
            if (vaultMap.delete(key)) {
                const master = getMasterKey(false)
                if (master) {
                    persistVault(master)
                }
            }
            legacyChecked.add(key)
            cleanupLegacyKey(key)
            return
        } catch (e) {
            switchToFile(e)
        }
    }
    loadFile()
    memory.delete(key)
    persistFile()
}

export const accountSecretKey = (accountId: number): string => `account:${accountId}`
export const oauthSecretKey = (accountId: number): string => `oauth:${accountId}`
export const calSourceSecretKey = (sourceId: number): string => `calsource:${sourceId}`
export const claudeKeyName = 'anthropic-api-key'
export const opencodeKeyName = 'opencode-api-key'
