// End-to-end HTTP Home Server test for Kito v0.5.0 features (isolated temp profile, no external services).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import type http from 'node:http'
import type { AddressInfo } from 'node:net'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'kito-v050-e2e-'))
process.env.OCTO_HOME = HOME
process.env.OCTO_SECRETS = 'memory'
process.env.OCTO_QUIET = '1'
process.env.OCTO_LANG = 'en'

import { closeDb, insert, now } from '../src/core/db'
import { sync } from '../src/core/sync'
import { createPairingCode } from '../src/server/auth'
import { runServer } from '../src/server/server'
import { decodeWire, encodeWire } from '../src/shared/wire'

let server: http.Server
let base = ''
let token = ''
let threadId = 0
let attId = 0

async function rpc<T = unknown>(method: string, ...args: unknown[]): Promise<T> {
    const r = await fetch(`${base}/api/call`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: encodeWire({ method, args }),
    })
    const j = decodeWire<{ result?: T; error?: string }>(await r.text())
    if (j.error) {
        throw new Error(j.error)
    }
    return j.result as T
}

describe('Kito v0.5.0 Home Server E2E', () => {
    before(async () => {
        const webRoot = path.resolve(process.cwd(), 'out', 'renderer')
        server = await runServer({ port: 0, host: '127.0.0.1', webRoot })
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

        // Pair a test client
        const { code } = createPairingCode()
        const pairRes = await fetch(`${base}/api/pair`, {
            method: 'POST',
            body: encodeWire({ code, name: 'E2E Runner' }),
        })
        const paired = decodeWire<{ token: string }>(await pairRes.text())
        token = paired.token

        // Seed isolated test data directly into SQLite
        const ts = now()
        const accId = insert('accounts', {
            email: 'demo@kito.local',
            name: 'Demo User',
            label: 'Work',
            provider: 'imap',
            auth: 'password',
            username: 'demo',
            imap_host: '127.0.0.1',
            imap_port: 3143,
            imap_secure: 0,
            smtp_host: '127.0.0.1',
            smtp_port: 3025,
            smtp_secure: 0,
            color: '#2563eb',
            created_at: ts,
        })
        const inboxId = insert('folders', {
            account_id: accId,
            path: 'INBOX',
            name: 'Inbox',
            role: 'inbox',
            total: 2,
            unread: 1,
        })
        threadId = insert('threads', {
            account_id: accId,
            subject: 'Contract review',
            last_date: ts,
            category: 'people',
        })
        const msgId = insert('messages', {
            account_id: accId,
            folder_id: inboxId,
            uid: 1,
            thread_id: threadId,
            msgid: '<e2e-1@kito.local>',
            subject: 'Contract review',
            from_name: 'Elena',
            from_email: 'elena@partner.example',
            to_json: JSON.stringify([{ email: 'demo@kito.local' }]),
            date: ts,
            seen: 0,
            has_attachments: 1,
            body_state: 1,
            category: 'people',
            snippet: 'Please review the attached text summary.',
            created_at: ts,
        })
        insert('bodies', {
            message_id: msgId,
            text: 'Please review the attached text summary.',
            html: '<p>Please review the attached text summary.</p>',
            fetched_at: ts,
        })
        const samplePath = path.join(HOME, 'summary.txt')
        fs.writeFileSync(samplePath, 'Kito v0.5.0 E2E attachment preview content!')
        attId = insert('attachments', {
            message_id: msgId,
            part: '2',
            filename: 'summary.txt',
            mime: 'text/plain',
            size: fs.statSync(samplePath).size,
            inline: 0,
            path: samplePath,
        })

        const subThread = insert('threads', {
            account_id: accId,
            subject: 'Product Updates',
            last_date: ts - 5000,
            category: 'newsletter',
        })
        insert('messages', {
            account_id: accId,
            folder_id: inboxId,
            uid: 2,
            thread_id: subThread,
            msgid: '<e2e-2@kito.local>',
            subject: 'Product Updates',
            from_name: 'Acme News',
            from_email: 'updates@acme.example',
            to_json: JSON.stringify([{ email: 'demo@kito.local' }]),
            date: ts - 5000,
            seen: 0,
            body_state: 1,
            category: 'newsletter',
            list_unsubscribe: '<https://acme.example/unsub>',
            list_unsubscribe_post: 'List-Unsubscribe=One-Click',
            snippet: 'Monthly changelog',
            created_at: ts,
        })
    })

    after(async () => {
        server.close()
        await sync.stopAll()
        closeDb()
        fs.rmSync(HOME, { recursive: true, force: true })
    })

    it('serves the sign-in page when unauthenticated and the React web app when authenticated', async () => {
        const unauth = await fetch(`${base}/`)
        assert.equal(unauth.status, 200)
        assert.match(await unauth.text(), /Kito — sign in/i)

        const auth = await fetch(`${base}/`, { headers: { Authorization: `Bearer ${token}` } })
        assert.equal(auth.status, 200)
        assert.match(await auth.text(), /<div id="root"/i)
    })

    it('roundtrips private notes, subscriptions, attachment preview, and OpenCode config over HTTP RPC', async () => {
        await rpc('setThreadNote', threadId, 'Signed off with legal')
        const tv = await rpc<{ thread: { note: string | null } }>('getThread', threadId)
        assert.equal(tv.thread.note, 'Signed off with legal')

        const subs = await rpc<{ email: string; can_one_click: boolean }[]>('listSubscriptions')
        assert.equal(subs.length, 1)
        assert.equal(subs[0].email, 'updates@acme.example')
        assert.equal(subs[0].can_one_click, true)

        const preview = await rpc<{ kind: string; text?: string }>('getAttachmentPreview', attId)
        assert.equal(preview.kind, 'text')
        assert.match(preview.text || '', /Kito v0\.5\.0 E2E/)

        await rpc('setOpencodeKey', 'oc_e2e_key')
        const ai = await rpc<{ hasOpencodeKey: boolean }>('aiStatus')
        assert.equal(ai.hasOpencodeKey, true)
    })
})
