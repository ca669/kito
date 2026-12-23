// Unit tests for Kito v0.5.0: Attachment Guard (EN/DE/PL), Attachment Preview classification, and OpenCode AI provider.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

process.env.OCTO_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'kito-v050-unit-'))
process.env.OCTO_SECRETS = 'memory'
process.env.OCTO_QUIET = '1'
process.env.OCTO_LANG = 'en'

import { initCore } from '../src/core/boot'
import { complete, hasOpencodeKey, opencodeModels, setOpencodeKey } from '../src/core/ai/provider'
import { updateSettings } from '../src/core/settings'
import { classifyAttachmentPreview, detectForgottenAttachment } from '../src/shared/attachment-guard'

describe('Pre-Send Attachment Guard (EN / DE / PL)', () => {
    it('detects English attachment phrases when no files are attached', () => {
        assert.ok(detectForgottenAttachment('Invoice', 'Hi, I have attached the invoice PDF.', 0))
        assert.ok(detectForgottenAttachment('Report', 'Please find attached the Q4 numbers.', 0))
        assert.ok(detectForgottenAttachment('Docs', 'See attached for details.', 0))
        assert.ok(detectForgottenAttachment('Screenshot attached', 'Here you go.', 0))
    })

    it('detects German attachment phrases when no files are attached', () => {
        const hit1 = detectForgottenAttachment('Rechnung', 'Hallo Anna, anbei sende ich dir die Rechnung.', 0)
        assert.ok(hit1)
        assert.match(hit1.matched, /anbei/i)
        assert.ok(detectForgottenAttachment('Unterlagen', 'Siehe Anhang für die Details.', 0))
        assert.ok(detectForgottenAttachment('PDF', 'Im Anhang findest du den Vertrag.', 0))
        assert.ok(detectForgottenAttachment('Dateien', 'Ich habe das Dokument beigefügt.', 0))
        assert.ok(detectForgottenAttachment('Foto', 'Das Bild ist angehängt.', 0))
    })

    it('detects Polish attachment phrases when no files are attached', () => {
        assert.ok(detectForgottenAttachment('Faktura', 'W załączniku przesyłam fakturę.', 0))
        assert.ok(detectForgottenAttachment('Dokumenty', 'Załączam umowę do podpisu.', 0))
        assert.ok(detectForgottenAttachment('Raport', 'Przesyłam plik w załączeniu.', 0))
    })

    it('returns null when at least one file is already attached', () => {
        assert.equal(detectForgottenAttachment('Rechnung', 'Anbei die Rechnung.', 1), null)
        assert.equal(detectForgottenAttachment('Invoice', 'Please find attached.', 2), null)
    })

    it('ignores quoted lines, URLs, and normal emails', () => {
        assert.equal(detectForgottenAttachment('Re: Invoice', 'Thanks, got it!\n\n> Please find attached the invoice.', 0), null)
        assert.equal(detectForgottenAttachment('Link', 'Check https://example.com/attached-file for info.', 0), null)
        assert.equal(detectForgottenAttachment('Meeting tomorrow', 'Hey, does 10:00 work for you?', 0), null)
    })
})

describe('Attachment Preview classifier', () => {
    it('classifies images, PDFs, text/code, and unsupported binaries accurately', () => {
        assert.equal(classifyAttachmentPreview('photo.png', 'image/png'), 'image')
        assert.equal(classifyAttachmentPreview('diagram.svg', 'image/svg+xml'), 'image')
        assert.equal(classifyAttachmentPreview('scan.webp', 'application/octet-stream'), 'image')
        assert.equal(classifyAttachmentPreview('invoice.pdf', 'application/pdf'), 'pdf')
        assert.equal(classifyAttachmentPreview('doc.PDF', 'application/octet-stream'), 'pdf')
        assert.equal(classifyAttachmentPreview('config.json', 'application/json'), 'text')
        assert.equal(classifyAttachmentPreview('notes.md', 'application/octet-stream'), 'text')
        assert.equal(classifyAttachmentPreview('server.log', 'text/plain; charset=utf-8'), 'text')
        assert.equal(classifyAttachmentPreview('archive.zip', 'application/zip'), 'unsupported')
        assert.equal(classifyAttachmentPreview('setup.dmg', 'application/octet-stream'), 'unsupported')
    })
})

describe('OpenCode AI Provider (mocked HTTP server)', () => {
    let mockServer: http.Server
    let mockUrl = ''
    let nextStatus = 200
    let rejectJsonFormatOnce = false
    let lastAuthHeader = ''
    let lastBody: Record<string, unknown> | null = null

    before(async () => {
        initCore()
        mockServer = http.createServer(async (req, res) => {
            lastAuthHeader = String(req.headers.authorization || '')
            if (req.url === '/v1/models' && req.method === 'GET') {
                if (nextStatus !== 200) {
                    res.writeHead(nextStatus)
                    res.end('error')
                    return
                }
                res.writeHead(200, { 'Content-Type': 'application/json' })
                res.end(
                    JSON.stringify({
                        data: [
                            { id: 'big-pickle', name: 'Big Pickle' },
                            { id: 'gpt-5.2', name: 'GPT-5.2' },
                            { id: 'big-pickle', name: 'Duplicate' },
                        ],
                    }),
                )
                return
            }
            if (req.url === '/v1/chat/completions' && req.method === 'POST') {
                const chunks: Buffer[] = []
                for await (const c of req) {
                    chunks.push(c as Buffer)
                }
                const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>
                lastBody = body
                if (nextStatus !== 200) {
                    res.writeHead(nextStatus, { 'Content-Type': 'text/plain' })
                    res.end('simulated error')
                    return
                }
                if (rejectJsonFormatOnce && body.response_format) {
                    rejectJsonFormatOnce = false
                    res.writeHead(400, { 'Content-Type': 'application/json' })
                    res.end(JSON.stringify({ error: 'response_format unsupported' }))
                    return
                }
                if (body.stream) {
                    res.writeHead(200, { 'Content-Type': 'text/event-stream' })
                    res.write(`data: ${JSON.stringify({ model: body.model, choices: [{ delta: { content: 'Hello ' } }] })}\n\n`)
                    res.write(`data: ${JSON.stringify({ model: body.model, choices: [{ delta: { content: 'OpenCode!' } }] })}\n\n`)
                    res.write('data: [DONE]\n\n')
                    res.end()
                    return
                }
                res.writeHead(200, { 'Content-Type': 'application/json' })
                res.end(
                    JSON.stringify({
                        model: body.model,
                        choices: [{ message: { content: '<think>internal reasoning</think>Concise reply from OpenCode.' } }],
                    }),
                )
                return
            }
            res.writeHead(404)
            res.end('not found')
        })
        await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', resolve))
        const port = (mockServer.address() as AddressInfo).port
        mockUrl = `http://127.0.0.1:${port}/v1`
        updateSettings({
            ai: {
                provider: 'opencode',
                ollamaUrl: 'http://127.0.0.1:11434',
                ollamaModel: 'gemma3:12b',
                ollamaEmbedModel: '',
                claudeModel: 'claude-opus-5-5',
                opencodeUrl: mockUrl,
                opencodeModel: 'big-pickle',
                smartCategorize: false,
                autoSummaries: false,
                replyLanguage: 'auto',
                persona: '',
            },
        })
    })

    after(() => {
        setOpencodeKey(null)
        mockServer.close()
    })

    it('fetches and deduplicates live models from OpenCode /models endpoint', async () => {
        setOpencodeKey('oc_test_secret_key')
        assert.equal(hasOpencodeKey(), true)
        const models = await opencodeModels()
        assert.equal(models.length, 2)
        assert.equal(models[0].id, 'big-pickle')
        assert.equal(lastAuthHeader, 'Bearer oc_test_secret_key')
    })

    it('completes non-streaming requests and strips <think> tags', async () => {
        setOpencodeKey('oc_test_secret_key')
        const res = await complete({
            provider: 'opencode',
            system: 'You are helpful.',
            messages: [{ role: 'user', content: 'Summarize this' }],
        })
        assert.equal(res.provider, 'opencode')
        assert.equal(res.model, 'big-pickle')
        assert.equal(res.text, 'Concise reply from OpenCode.')
        assert.equal(lastBody?.stream, false)
    })

    it('streams SSE chunks to onDelta', async () => {
        const deltas: string[] = []
        const res = await complete({
            provider: 'opencode',
            system: 'Stream test',
            messages: [{ role: 'user', content: 'Hi' }],
            onDelta: (d) => deltas.push(d),
        })
        assert.deepEqual(deltas, ['Hello ', 'OpenCode!'])
        assert.equal(res.text, 'Hello OpenCode!')
    })

    it('retries cleanly when a model rejects response_format in JSON mode', async () => {
        rejectJsonFormatOnce = true
        const res = await complete({
            provider: 'opencode',
            system: 'Return JSON',
            messages: [{ role: 'user', content: 'Classify' }],
            json: true,
        })
        assert.equal(res.text, 'Concise reply from OpenCode.')
        assert.equal(lastBody?.response_format, undefined)
    })

    it('reports clear errors for 401, 429, and missing API key', async () => {
        nextStatus = 401
        await assert.rejects(
            () => complete({ provider: 'opencode', system: 's', messages: [{ role: 'user', content: 'hi' }] }),
            /Invalid OpenCode API key/i,
        )
        nextStatus = 429
        await assert.rejects(
            () => complete({ provider: 'opencode', system: 's', messages: [{ role: 'user', content: 'hi' }] }),
            /rate limit/i,
        )
        nextStatus = 200
        setOpencodeKey(null)
        assert.equal(hasOpencodeKey(), false)
        await assert.rejects(
            () => complete({ provider: 'opencode', system: 's', messages: [{ role: 'user', content: 'hi' }] }),
            /No OpenCode API key/i,
        )
    })
})
