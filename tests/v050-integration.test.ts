// Integration tests for Kito v0.5.0 core service: Private Thread Notes, Subscriptions Hub,
// Archive-by-Sender with Undo, Attachment Quick Preview, and OpenCode key/settings permissions.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'

const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'kito-v050-int-'))
process.env.OCTO_HOME = HOME
process.env.OCTO_SECRETS = 'memory'
process.env.OCTO_QUIET = '1'
process.env.OCTO_LANG = 'en'

import { initCore } from '../src/core/boot'
import { closeDb, insert, now } from '../src/core/db'
import { createService, AccessError } from '../src/core/service'

describe('Kito v0.5.0 core integration', () => {
    const ui = createService('ui')
    const cli = createService('cli')
    let accountId = 0
    let inboxFolderId = 0
    let peopleThreadId = 0
    let newsThread1Id = 0
    let newsThread2Id = 0
    let pngAttId = 0
    let txtAttId = 0
    let zipAttId = 0

    before(() => {
        initCore()
        const ts = now()
        accountId = insert('accounts', {
            email: 'pascal@kito.local',
            name: 'Pascal',
            label: 'Personal',
            provider: 'imap',
            auth: 'password',
            username: 'pascal',
            imap_host: '127.0.0.1',
            imap_port: 3143,
            imap_secure: 0,
            smtp_host: '127.0.0.1',
            smtp_port: 3025,
            smtp_secure: 0,
            color: '#2563eb',
            agent_access: 'read',
            created_at: ts,
        })
        inboxFolderId = insert('folders', {
            account_id: accountId,
            path: 'INBOX',
            name: 'Inbox',
            role: 'inbox',
            total: 3,
            unread: 2,
        })

        // 1. Personal conversation with attachments
        peopleThreadId = insert('threads', {
            account_id: accountId,
            subject: 'Project kickoff & invoice',
            last_date: ts - 1000,
            category: 'people',
        })
        const m1 = insert('messages', {
            account_id: accountId,
            folder_id: inboxFolderId,
            uid: 101,
            thread_id: peopleThreadId,
            msgid: '<m1@kito.local>',
            subject: 'Project kickoff & invoice',
            from_name: 'Anna',
            from_email: 'anna@studio.example',
            to_json: JSON.stringify([{ email: 'pascal@kito.local' }]),
            date: ts - 1000,
            seen: 1,
            has_attachments: 1,
            body_state: 1,
            category: 'people',
            snippet: 'Here are the mockups and notes.',
            created_at: ts,
        })
        insert('bodies', {
            message_id: m1,
            text: 'Here are the mockups and notes.',
            html: '<p>Here are the mockups and notes.</p>',
            fetched_at: ts,
        })

        const attDir = path.join(HOME, 'test-atts')
        fs.mkdirSync(attDir, { recursive: true })
        const pngFile = path.join(attDir, 'mockup.png')
        const txtFile = path.join(attDir, 'notes.json')
        const zipFile = path.join(attDir, 'bundle.zip')
        // Minimal 1x1 PNG bytes
        fs.writeFileSync(
            pngFile,
            Buffer.from(
                '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360000000020001e221bc330000000049454e44ae426082',
                'hex',
            ),
        )
        fs.writeFileSync(txtFile, JSON.stringify({ project: 'Kito', version: '0.5.0' }, null, 2))
        fs.writeFileSync(zipFile, Buffer.from([0x50, 0x4b, 0x05, 0x06]))

        pngAttId = insert('attachments', {
            message_id: m1,
            part: '2',
            filename: 'mockup.png',
            mime: 'image/png',
            size: fs.statSync(pngFile).size,
            inline: 0,
            path: pngFile,
        })
        txtAttId = insert('attachments', {
            message_id: m1,
            part: '3',
            filename: 'notes.json',
            mime: 'application/json',
            size: fs.statSync(txtFile).size,
            inline: 0,
            path: txtFile,
        })
        zipAttId = insert('attachments', {
            message_id: m1,
            part: '4',
            filename: 'bundle.zip',
            mime: 'application/zip',
            size: fs.statSync(zipFile).size,
            inline: 0,
            path: zipFile,
        })

        // 2. Two newsletter messages from same sender (1 unread, 1 read -> 50% read rate, RFC 8058 1-click)
        newsThread1Id = insert('threads', {
            account_id: accountId,
            subject: 'Weekly Dev Digest #42',
            last_date: ts - 2000,
            category: 'newsletter',
        })
        insert('messages', {
            account_id: accountId,
            folder_id: inboxFolderId,
            uid: 102,
            thread_id: newsThread1Id,
            msgid: '<n1@digest.example>',
            subject: 'Weekly Dev Digest #42',
            from_name: 'Dev Digest',
            from_email: 'news@digest.example',
            to_json: JSON.stringify([{ email: 'pascal@kito.local' }]),
            date: ts - 2000,
            seen: 0,
            body_state: 1,
            category: 'newsletter',
            list_unsubscribe: '<https://digest.example/unsub?u=1>',
            list_unsubscribe_post: 'List-Unsubscribe=One-Click',
            snippet: 'Top TypeScript stories this week',
            created_at: ts,
        })

        newsThread2Id = insert('threads', {
            account_id: accountId,
            subject: 'Weekly Dev Digest #41',
            last_date: ts - 86_400_000,
            category: 'newsletter',
        })
        insert('messages', {
            account_id: accountId,
            folder_id: inboxFolderId,
            uid: 103,
            thread_id: newsThread2Id,
            msgid: '<n2@digest.example>',
            subject: 'Weekly Dev Digest #41',
            from_name: 'Dev Digest',
            from_email: 'news@digest.example',
            to_json: JSON.stringify([{ email: 'pascal@kito.local' }]),
            date: ts - 86_400_000,
            seen: 1,
            body_state: 1,
            category: 'newsletter',
            list_unsubscribe: '<https://digest.example/unsub?u=1>',
            list_unsubscribe_post: 'List-Unsubscribe=One-Click',
            snippet: 'Last week edition',
            created_at: ts,
        })
    })

    after(() => {
        closeDb()
        fs.rmSync(HOME, { recursive: true, force: true })
    })

    it('creates, searches, updates, and clears private thread notes', () => {
        // Agent with read-only access cannot set thread notes
        assert.throws(() => cli.setThreadNote(peopleThreadId, 'nope'), AccessError)

        const saved = ui.setThreadNote(peopleThreadId, '  Called Anna — DHL tracking #1Z999  ')
        assert.equal(saved.ok, true)

        const tv = ui.getThread(peopleThreadId)
        assert.equal(tv?.thread.note, 'Called Anna — DHL tracking #1Z999')

        // Search via has:note and note:<text>
        const byHas = ui.search('has:note')
        assert.equal(byHas.threads.length, 1)
        assert.equal(byHas.threads[0].thread_id, peopleThreadId)

        const byText = ui.search('note:tracking')
        assert.equal(byText.threads.length, 1)
        assert.equal(byText.threads[0].thread_id, peopleThreadId)

        // Clear note
        ui.setThreadNote(peopleThreadId, '   ')
        assert.equal(ui.getThread(peopleThreadId)?.thread.note, null)
        assert.equal(ui.search('has:note').threads.length, 0)
    })

    it('aggregates subscriptions with read rates and supports archiveFromSender + undo', () => {
        const subs = ui.listSubscriptions()
        assert.equal(subs.length, 1)
        const s = subs[0]
        assert.equal(s.email, 'news@digest.example')
        assert.equal(s.name, 'Dev Digest')
        assert.equal(s.total, 2)
        assert.equal(s.unread, 1)
        assert.equal(s.read_rate, 50)
        assert.equal(s.can_one_click, true)
        assert.equal(s.has_unsubscribe, true)

        // Archive all inbox messages from this newsletter sender
        const res = ui.archiveFromSender('news@digest.example')
        assert.equal(res.affected, 2)
        assert.ok(res.undo)

        // Inbox now only has the personal thread
        const inboxAfter = ui.listThreads({ kind: 'smart' })
        assert.equal(inboxAfter.length, 1)
        assert.equal(inboxAfter[0].thread_id, peopleThreadId)

        // Undo restores both newsletter threads
        assert.equal(ui.undo(res.undo!), true)
        const inboxRestored = ui.listThreads({ kind: 'smart' })
        assert.equal(inboxRestored.length, 3)
    })

    it('returns inline attachment previews for images and text and unsupported for zip', async () => {
        const png = await ui.getAttachmentPreview(pngAttId)
        assert.equal(png.kind, 'image')
        assert.ok(png.dataBase64 && png.dataBase64.length > 20)

        const txt = await ui.getAttachmentPreview(txtAttId)
        assert.equal(txt.kind, 'text')
        assert.match(txt.text || '', /"version": "0\.5\.0"/)

        const zip = await ui.getAttachmentPreview(zipAttId)
        assert.equal(zip.kind, 'unsupported')
        assert.equal(zip.dataBase64, undefined)
    })

    it('persists attachmentGuard setting and protects OpenCode API key from agent writes', async () => {
        assert.equal(ui.getSettings().attachmentGuard, true)
        ui.updateSettings({ attachmentGuard: false })
        assert.equal(ui.getSettings().attachmentGuard, false)
        ui.updateSettings({ attachmentGuard: true })

        assert.throws(() => cli.setOpencodeKey('evil'), AccessError)
        ui.setOpencodeKey('oc_live_123')
        const st = await ui.aiStatus()
        assert.equal(st.hasOpencodeKey, true)
        assert.ok(st.opencodeModels.length > 0)
        ui.setOpencodeKey(null)
    })

    it('manages local To-Do items linked to email threads', () => {
        assert.equal(ui.openTodoCount(), 0)
        const t1 = ui.addTodo({
            title: 'Confirm Jan 15 call with Ralf & Benedict',
            thread_id: peopleThreadId,
            thread_subject: 'Project kickoff & invoice',
            from_email: 'anna@studio.example',
        })
        // Re-adding the same to-do for the same thread deduplicates cleanly
        const t1Dup = ui.addTodo({
            title: '  confirm jan 15 call with ralf & benedict  ',
            thread_id: peopleThreadId,
        })
        assert.equal(t1Dup.id, t1.id)
        const t2 = ui.addTodo({ title: 'Send updated invoice' })
        assert.equal(ui.openTodoCount(), 2)
        assert.equal(ui.aiHasSummary(peopleThreadId), false)
        assert.equal(ui.listTodos('open').length, 2)
        assert.equal(t1.thread_id, peopleThreadId)

        const toggled = ui.toggleTodo(t1.id, true)
        assert.equal(toggled.done, true)
        assert.equal(ui.openTodoCount(), 1)
        assert.equal(ui.listTodos('done').length, 1)

        const cleared = ui.clearCompletedTodos()
        assert.equal(cleared, 1)
        assert.equal(ui.listTodos('all').length, 1)

        ui.deleteTodo(t2.id)
        assert.equal(ui.openTodoCount(), 0)
    })
})
