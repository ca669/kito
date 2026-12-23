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
import { matchesAutoAnalyzeSender, parseSummaryTodos } from '../src/shared/summary-todos'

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
                cliTool: 'claude',
                cliCommand: '',
                cliModel: '',
                smartCategorize: false,
                autoSummaries: false,
                autoAnalyzeSenders: [],
                autoExtractTodos: false,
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

describe('Local CLI AI Provider (Claude & Codex headless)', () => {
    const tmpBinDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kito-mock-cli-'))
    const mockClaude = path.join(tmpBinDir, 'mock-claude.mjs')
    const mockCodex = path.join(tmpBinDir, 'mock-codex.mjs')

    before(() => {
        fs.writeFileSync(
            mockClaude,
            `#!${process.execPath}
const args = process.argv.slice(2);
const streaming = args.includes('stream-json');
if (!args.includes('--tools')) process.exit(2);
let input = '';
process.stdin.on('data', (c) => input += c);
process.stdin.on('end', () => {
    if (streaming) {
        console.log(JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Hallo ' } }));
        console.log(JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'Claude CLI!' } }));
    } else {
        console.log(JSON.stringify({ result: 'Antwort von Claude CLI: ' + input.trim() }));
    }
});
`,
            { mode: 0o755 },
        )
        fs.writeFileSync(
            mockCodex,
            `#!${process.execPath}
import fs from 'node:fs';
const args = process.argv.slice(2);
const outIdx = args.indexOf('--output-last-message');
if (outIdx < 0 || !args.includes('read-only')) process.exit(2);
const outFile = args[outIdx + 1];
let input = '';
process.stdin.on('data', (c) => input += c);
process.stdin.on('end', () => {
    fs.writeFileSync(outFile, 'Antwort von Codex CLI: ' + input.trim().split('\\n').pop());
});
`,
            { mode: 0o755 },
        )
    })

    after(() => {
        fs.rmSync(tmpBinDir, { recursive: true, force: true })
    })

    it('runs Claude CLI headless with tools disabled (non-streaming and streaming)', async () => {
        updateSettings({
            ai: {
                provider: 'cli',
                ollamaUrl: 'http://127.0.0.1:11434',
                ollamaModel: 'gemma3:12b',
                ollamaEmbedModel: '',
                claudeModel: 'claude-opus-5-5',
                opencodeUrl: 'https://opencode.ai/inference/openai/v1',
                opencodeModel: 'gpt-6-luna',
                cliTool: 'claude',
                cliCommand: mockClaude,
                cliModel: 'sonnet',
                smartCategorize: false,
                autoSummaries: false,
                autoAnalyzeSenders: [],
                autoExtractTodos: false,
                replyLanguage: 'de',
                persona: '',
            },
        })
        const res = await complete({
            provider: 'cli',
            system: 'Antworte auf Deutsch.',
            messages: [{ role: 'user', content: 'Testnachricht' }],
        })
        assert.equal(res.provider, 'cli:claude')
        assert.equal(res.model, 'sonnet')
        assert.equal(res.text, 'Antwort von Claude CLI: Testnachricht')

        const deltas: string[] = []
        const streamed = await complete({
            provider: 'cli',
            system: 'Stream',
            messages: [{ role: 'user', content: 'Hi' }],
            onDelta: (d) => deltas.push(d),
        })
        assert.deepEqual(deltas, ['Hallo ', 'Claude CLI!'])
        assert.equal(streamed.text, 'Hallo Claude CLI!')
    })

    it('runs Codex CLI headless in read-only sandbox and reads --output-last-message', async () => {
        updateSettings({
            ai: {
                provider: 'cli',
                ollamaUrl: 'http://127.0.0.1:11434',
                ollamaModel: 'gemma3:12b',
                ollamaEmbedModel: '',
                claudeModel: 'claude-opus-5-5',
                opencodeUrl: 'https://opencode.ai/inference/openai/v1',
                opencodeModel: 'gpt-6-luna',
                cliTool: 'codex',
                cliCommand: mockCodex,
                cliModel: 'o4-mini',
                smartCategorize: false,
                autoSummaries: false,
                autoAnalyzeSenders: [],
                autoExtractTodos: false,
                replyLanguage: 'de',
                persona: '',
            },
        })
        const res = await complete({
            provider: 'cli',
            system: 'System',
            messages: [{ role: 'user', content: 'Bitte zusammenfassen' }],
        })
        assert.equal(res.provider, 'cli:codex')
        assert.equal(res.model, 'o4-mini')
        assert.equal(res.text, 'Antwort von Codex CLI: Bitte zusammenfassen')
    })

    it('returns a clear error when the CLI binary does not exist', async () => {
        updateSettings({
            ai: {
                provider: 'cli',
                ollamaUrl: 'http://127.0.0.1:11434',
                ollamaModel: 'gemma3:12b',
                ollamaEmbedModel: '',
                claudeModel: 'claude-opus-5-5',
                opencodeUrl: 'https://opencode.ai/inference/openai/v1',
                opencodeModel: 'gpt-6-luna',
                cliTool: 'claude',
                cliCommand: '/nonexistent/path/to/claude-missing',
                cliModel: '',
                smartCategorize: false,
                autoSummaries: false,
                autoAnalyzeSenders: [],
                autoExtractTodos: false,
                replyLanguage: 'de',
                persona: '',
            },
        })
        await assert.rejects(
            () => complete({ provider: 'cli', system: 's', messages: [{ role: 'user', content: 'hi' }] }),
            /was not found/i,
        )
    })
})

describe('Summary To-Do parser (EN / DE / PL)', () => {
    it('extracts German single-line and bulleted Zu erledigen items', () => {
        const md = `**Kurz gesagt:** Videokonferenz zu Odena im Januar.
**Wichtige Punkte:**
- Pascal hat Interesse.
**Zu erledigen:**
Ralf und Benedict um Rückmeldung zum 15. Januar bitten; anschließend Uhrzeit abstimmen.`
        const parsed = parseSummaryTodos(md)
        assert.match(parsed.body, /Kurz gesagt/)
        assert.doesNotMatch(parsed.body, /Zu erledigen/)
        assert.deepEqual(parsed.todos, [
            'Ralf und Benedict um Rückmeldung zum 15. Januar bitten; anschließend Uhrzeit abstimmen.',
        ])
    })

    it('extracts English and Polish bullet lists and filters out Nothing/Nichts/Brak', () => {
        const en = `**In short:** Contract ready.\n**To do:**\n- Sign PDF by Friday\n- Reply to Anna`
        assert.deepEqual(parseSummaryTodos(en).todos, ['Sign PDF by Friday', 'Reply to Anna'])

        const emptyDe = `**Kurz gesagt:** Info.\n**Zu erledigen:** Nichts.`
        assert.deepEqual(parseSummaryTodos(emptyDe).todos, [])

        const emptyEn = `**In short:** Newsletter.\n**To do:**\n- Nothing`
        assert.deepEqual(parseSummaryTodos(emptyEn).todos, [])

        const pl = `**W skrócie:** Faktura.\n**Do zrobienia:**\n1. Opłacić fakturę do piątku`
        assert.deepEqual(parseSummaryTodos(pl).todos, ['Opłacić fakturę do piątku'])
    })

    it('matches auto-analyze standard contacts by exact email or @domain', () => {
        const list = ['samuel@odena.de', '@prochorus.de']
        assert.equal(matchesAutoAnalyzeSender('Samuel@Odena.DE', list), true)
        assert.equal(matchesAutoAnalyzeSender('alice@prochorus.de', list), true)
        assert.equal(matchesAutoAnalyzeSender('bob@sub.prochorus.de', list), true)
        assert.equal(matchesAutoAnalyzeSender('stranger@other.de', list), false)
        assert.equal(matchesAutoAnalyzeSender('evilprochorus.de', list), false)
        assert.equal(matchesAutoAnalyzeSender(null, list), false)
    })
})
