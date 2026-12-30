// Unit tests for data:image/... -> cid: inline attachment conversion in src/core/send.ts
// Run: node --test tests/send-inline.test.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kito-send-inline-test-'))
process.env.OCTO_HOME = path.join(tmp, 'home')
process.env.OCTO_SECRETS = 'memory'

let M

before(async () => {
    const entry = path.join(tmp, 'entry.ts')
    const imp = (p) => JSON.stringify(path.join(root, p).replace(/\\/g, '/'))
    fs.writeFileSync(entry, `export { extractDataUriImages } from ${imp('src/core/send.ts')}\n`)
    const outfile = path.join(tmp, 'send.bundle.cjs')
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
})

after(() => {
    fs.rmSync(tmp, { recursive: true, force: true })
})

test('extractDataUriImages converts data:image/... (including ;filename=...) to deduplicated cid attachments', () => {
    // Minimal 1x1 PNG base64
    const png1 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const png2 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const html = [
        `<p>Hello</p>`,
        `<img src="data:image/png;filename=logo_full.png;base64,${png1}" alt="Logo">`,
        `<blockquote><img src="data:image/png;filename=logo_full.png;base64,${png1}" alt="Quoted Logo"></blockquote>`,
        `<img src='data:image/png;base64,${png2}' alt="Second">`,
    ].join('')

    const res = M.extractDataUriImages(html)
    assert.equal(res.attachments.length, 2, 'identical logo should be deduplicated into 1 attachment')
    assert.doesNotMatch(res.html, /data:image\//i, 'no raw data:image URIs should remain in outgoing HTML')
    assert.equal(res.attachments[0].filename, 'logo_full.png')
    assert.equal(res.attachments[0].contentType, 'image/png')
    assert.equal(res.attachments[0].contentDisposition, 'inline')
    assert.match(res.attachments[0].cid, /^img-[a-f0-9]{16}@kito\.mail$/)
    // Both occurrences of logo_full.png point to the same cid
    const cidMatches = res.html.match(new RegExp(res.attachments[0].cid.replace('.', '\\.'), 'g')) || []
    assert.equal(cidMatches.length, 2)
    assert.equal(res.attachments[1].filename, 'image-2.png')
})
