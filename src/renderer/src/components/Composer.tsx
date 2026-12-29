import Placeholder from '@tiptap/extension-placeholder'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import DOMPurify from 'dompurify'
import {
  AlarmClock, Bold, CalendarClock, ChevronsUpDown, Clock, FileText, Italic, Link2, List, ListOrdered, Lock, LockOpen, Maximize2, Minimize2, Paperclip, Quote, RemoveFormatting,
  Send, Signature, Sparkles, Strikethrough, Trash2, Underline as UnderlineIcon, X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { detectForgottenAttachment } from '../../../shared/attachment-guard'
import type { Address, Contact, DraftAttachment, DraftView, Signature as SignatureModel, Template } from '../../../shared/types'
import { availablePresets, formatWhen, parseWhen, presetLabel, presetTime } from '../../../shared/when'
import { api, errorText, stream } from '../lib/api'
import { displayName, fileSize, mdToHtml, stripSignatureHtml } from '../lib/format'
import { isNarrow } from '../lib/narrow'
import { type ComposerRequest, useStore } from '../lib/store'
import { askText, Button, cx, IconButton, Menu, type MenuItem, Modal, Spinner } from './ui'
import FreeSlotsModal from './FreeSlotsModal'
import { t } from '../../../shared/i18n'

function addrLabel(a: Address) {
  return a.name ? `${a.name} <${a.email}>` : a.email
}

function parseOne(s: string): Address | null {
  const v = s.trim().replace(/[,;]$/, '')
  if (!v) return null
  const m = v.match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/)
  if (m) return { name: m[1].trim() || undefined, email: m[2].trim().toLowerCase() }
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return { email: v.toLowerCase() }
  return null
}

function RecipientInput({
  label,
  placeholder,
  value,
  onChange,
  autoFocus,
  hideLabelWhenEmpty,
}: {
  label: string
  placeholder?: string
  value: Address[]
  onChange: (v: Address[]) => void
  autoFocus?: boolean
  hideLabelWhenEmpty?: boolean
}) {
  const [text, setText] = useState('')
  const [sugg, setSugg] = useState<Contact[]>([])
  const [hi, setHi] = useState(0)
  useEffect(() => {
    if (text.trim().length < 1) {
      setSugg([])
      return
    }
    const h = setTimeout(() => void api.suggestContacts(text.trim()).then((r) => (setSugg(r.filter((c) => !value.some((v) => v.email === c.email))), setHi(0))), 80)
    return () => clearTimeout(h)
  }, [text])
  const commit = (raw = text) => {
    const parts = raw.split(/[,;\n]/).map(parseOne).filter((x): x is Address => !!x)
    if (parts.length) {
      onChange([...value, ...parts.filter((p) => !value.some((v) => v.email === p.email))])
      setText('')
      setSugg([])
      return true
    }
    return false
  }
  const pick = (c: Contact) => {
    onChange([...value, { name: c.name || undefined, email: c.email }])
    setText('')
    setSugg([])
  }
  const showLabel = !hideLabelWhenEmpty || value.length > 0 || text.length > 0
  return (
    <div className="relative flex min-h-8 flex-wrap items-center gap-1.5 py-0.5">
      {showLabel && <span className="shrink-0 text-[13px] text-faint">{label}</span>}
      {value.map((a) => (
        <span key={a.email} title={a.email} className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[12.5px] font-medium text-accent">
          {displayName(a)}
          <button onClick={() => onChange(value.filter((v) => v.email !== a.email))} className="hover:opacity-70"><X size={11} /></button>
        </span>
      ))}
      <input
        autoFocus={autoFocus}
        value={text}
        placeholder={value.length === 0 ? placeholder : undefined}
        onChange={(e) => {
          const v = e.target.value
          if (/[,;]$/.test(v) && commit(v)) return
          setText(v)
        }}
        onPaste={(e) => {
          const pasted = e.clipboardData.getData('text')
          if (/[,;\n]/.test(pasted)) {
            e.preventDefault()
            commit(pasted)
          }
        }}
        onKeyDown={(e) => {
          if (sugg.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            setHi((h) => (h + (e.key === 'ArrowDown' ? 1 : -1) + sugg.length) % sugg.length)
          } else if ((e.key === 'Enter' || e.key === 'Tab') && sugg.length) {
            e.preventDefault()
            pick(sugg[hi])
          } else if ((e.key === 'Enter' || e.key === 'Tab') && text.trim()) {
            if (commit()) e.preventDefault()
          } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
        }}
        onBlur={() => setTimeout(() => (commit(), setSugg([])), 150)}
        className="h-7 min-w-[140px] flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-faint"
      />
      {sugg.length > 0 && (
        <div className="absolute left-0 top-full z-30 mt-1 w-[360px] max-w-[calc(100vw-80px)] overflow-hidden rounded-xl border border-line bg-surface py-1" style={{ boxShadow: 'var(--shadow)' }}>
          {sugg.map((c, i) => (
            <button key={c.email} onMouseDown={(e) => (e.preventDefault(), pick(c))} className={cx('flex w-full flex-col px-3 py-1.5 text-left', i === hi ? 'bg-accent-soft' : 'hover:bg-hover')}>
              <span className="text-[13px]">{c.name || c.email}</span>
              {c.name && <span className="text-[11.5px] text-muted">{c.email}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Toolbar({ editor }: { editor: Editor | null }) {
  if (!editor) return null
  const b = (active: boolean, onClick: () => void, icon: React.ReactNode, title: string) => (
    <IconButton size="sm" active={active} title={title} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>{icon}</IconButton>
  )
  return (
    <div className="flex items-center gap-0.5">
      {b(editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), <Bold size={14} />, t('Bold (Ctrl+B)'))}
      {b(editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), <Italic size={14} />, t('Italic (Ctrl+I)'))}
      {b(editor.isActive('underline'), () => editor.chain().focus().toggleUnderline().run(), <UnderlineIcon size={14} />, t('Underline (Ctrl+U)'))}
      {b(editor.isActive('strike'), () => editor.chain().focus().toggleStrike().run(), <Strikethrough size={14} />, t('Strikethrough'))}
      {b(editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), <List size={14} />, t('Bulleted list'))}
      {b(editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run(), <ListOrdered size={14} />, t('Numbered list'))}
      {b(editor.isActive('blockquote'), () => editor.chain().focus().toggleBlockquote().run(), <Quote size={14} />, t('Quote'))}
      {b(editor.isActive('link'), async () => {
        if (editor.isActive('link')) {
          editor.chain().focus().unsetLink().run()
          return
        }
        const url = await askText(t('Link address'), 'https://')
        if (url) editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
      }, <Link2 size={14} />, t('Link'))}
      {b(false, () => editor.chain().focus().unsetAllMarks().clearNodes().run(), <RemoveFormatting size={14} />, t('Clear formatting'))}
    </div>
  )
}

function WhenMenu({ kind, anchor, onPick, onClose }: { kind: 'send' | 'remind'; anchor: { x: number; y: number; placement?: 'down' | 'up' } | null; onPick: (ts: number) => void; onClose: () => void }) {
  const settings = useStore((s) => s.settings)
  const cfg = { morningHour: settings?.snoozeMorningHour ?? 8, eveningHour: settings?.snoozeEveningHour ?? 18 }
  const presets = availablePresets(kind === 'send' ? 'send' : 'remind', new Date(), cfg)
  const items: MenuItem[] = [
    ...presets.map((p) => ({ label: presetLabel(p), hint: formatWhen(presetTime(p, new Date(), cfg)), onClick: () => onPick(presetTime(p, new Date(), cfg)) })),
    { separator: true, label: '' },
    {
      label: t('Pick a date…'), onClick: async () => {
        const v = await askText(kind === 'send' ? t('When to send?') : t('When to remind you?'), '', t('e.g. tomorrow 9:00, fri 14:30, 20.10 8:15, in 3 days'))
        if (!v) return
        const ts = parseWhen(v, new Date(), cfg)
        if (ts) onPick(ts)
        else useStore.getState().toast({ level: 'error', message: t('I don’t understand the date “{date}”', { date: v }) })
      },
    },
  ]
  return <Menu items={items} anchor={anchor} onClose={onClose} />
}

export default function Composer({ request, standalone = false }: { request: ComposerRequest; standalone?: boolean }) {
  const { closeComposer, toast, settings } = useStore()
  const isMacStandalone = standalone && typeof navigator !== 'undefined' && /mac/i.test(navigator.platform)
  const finish = () => {
    if (standalone) {
      void window.octo.windowCmd('close')
    } else {
      closeComposer()
    }
  }
  const [draft, setDraft] = useState<DraftView | null>(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState<Address[]>([])
  const [cc, setCc] = useState<Address[]>([])
  const [bcc, setBcc] = useState<Address[]>([])
  const [showCc, setShowCc] = useState(false)
  const [subject, setSubject] = useState('')
  const [attachments, setAttachments] = useState<DraftAttachment[]>([])
  const [signature, setSignature] = useState(true)
  const [remindAt, setRemindAt] = useState<number | null>(null)
  const [identities, setIdentities] = useState<{ email: string; name: string; account_id: number; is_default?: number; signature_id?: number | null }[]>([])
  const [signatures, setSignatures] = useState<SignatureModel[]>([])
  const [saving, setSaving] = useState(false)
  const [sending, setSending] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [menus, setMenus] = useState<{ which: 'send' | 'remind' | 'ai' | 'tpl' | 'pgp' | 'from'; x: number; y: number; placement: 'down' | 'up' } | null>(null)
  const openMenu = (which: 'send' | 'remind' | 'ai' | 'tpl' | 'pgp' | 'from', el: HTMLElement, placement: 'down' | 'up' = 'down') => {
    const r = el.getBoundingClientRect()
    setMenus({ which, x: r.left, y: placement === 'down' ? r.bottom + 6 : r.top, placement })
  }
  const [pgpMode, setPgpMode] = useState<'off' | 'sign' | 'encrypt'>('off')
  const [pgpStatus, setPgpStatus] = useState<{ canSign: boolean; canEncrypt: boolean; missingRecipients: string[] }>({
    canSign: false,
    canEncrypt: false,
    missingRecipients: [],
  })
  const [templates, setTemplates] = useState<Template[]>([])
  const [expanded, setExpanded] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [attachGuard, setAttachGuard] = useState<{ matched: string; sendAt?: number } | null>(null)
  const [slotsOpen, setSlotsOpen] = useState(false)
  const dirty = useRef(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const draftRef = useRef<DraftView | null>(null)
  draftRef.current = draft

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true }, heading: { levels: [2, 3] } }),
      Placeholder.configure({ placeholder: request.mode === 'new' ? t('Write your message…') : t('Write a reply…') }),
    ],
    content: '',
    onUpdate: () => {
      dirty.current = true
      scheduleSave()
    },
    editorProps: {
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files || [])
        if (!files.length) return false
        void addFiles(files)
        return true
      },
    },
  })

  // initialise the draft from the request (wait until TipTap editor is mounted so setContent never drops the body)
  useEffect(() => {
    if (!editor) {
      return
    }
    let cancelled = false
    void (async () => {
      try {
        const [ids, sigs] = await Promise.all([api.listIdentities(), api.listSignatures()])
        if (!cancelled) {
          setIdentities(ids as typeof identities)
          setSignatures(sigs)
        }
        let d: DraftView
        const pre = request.prefill
        // replying in a conversation that already has an unsent reply continues that draft
        const existing =
          request.mode !== 'new' && request.mode !== 'edit' && request.threadId && !pre?.html
            ? (await api.getThread(request.threadId))?.drafts.find((x) => x.status === 'draft' && (x.reply_kind === 'forward') === (request.mode === 'forward'))
            : undefined
        if (request.mode === 'edit' && request.draftId) d = await api.getDraft(request.draftId)
        else if (existing) d = existing
        else if (request.mode === 'reply' || request.mode === 'replyall') d = await api.saveDraft({ reply_to_message_id: request.messageId, reply_all: request.mode === 'replyall', html: pre?.html })
        else if (request.mode === 'forward') d = await api.saveDraft({ forward_of_message_id: request.messageId })
        else d = await api.saveDraft({ account_id: request.accountId, to: pre?.to, subject: pre?.subject, html: pre?.html })
        if (cancelled) return
        setDraft(d)
        useStore.getState().setComposerDraft(d.id)
        setFrom(d.from_email || '')
        setTo(d.to)
        setCc(d.cc)
        setBcc(d.bcc)
        setShowCc(d.cc.length > 0 || d.bcc.length > 0)
        setSubject(d.subject)
        setAttachments(d.attachments)
        setSignature(d.signature)
        setRemindAt(d.remind_at)
        editor?.commands.setContent(stripSignatureHtml(d.html || '').replace(/^<p><\/p>$/, ''), { emitUpdate: false })
        setTimeout(() => editor?.commands.focus(request.mode === 'new' ? undefined : 'start'), 30)
      } catch (e) {
        toast({ level: 'error', message: errorText(e) })
        finish()
      }
    })()
    return () => {
      cancelled = true
    }
  }, [request.key, editor])

  const collect = useCallback(() => ({
    id: draftRef.current!.id,
    from_email: from || undefined,
    to, cc, bcc, subject,
    html: editor?.getHTML() || '',
    attachments,
    signature,
  }), [from, to, cc, bcc, subject, attachments, signature, editor])

  const save = useCallback(async () => {
    if (!draftRef.current) return null
    setSaving(true)
    try {
      const d = await api.saveDraft(collect())
      dirty.current = false
      return d
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
      return null
    } finally {
      setSaving(false)
    }
  }, [collect])

  const scheduleSave = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(() => void saveRef.current(), 1200)
  }
  const saveRef = useRef(save)
  saveRef.current = save

  useEffect(() => {
    if (draft) {
      dirty.current = true
      scheduleSave()
    }
  }, [from, to, cc, bcc, subject, attachments, signature])

  // leaving the composer (navigating away, closing a thread) never loses typed text
  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    if (dirty.current && draftRef.current) void saveRef.current()
  }, [])

  const isEmpty = () => !to.length && !cc.length && !subject.trim() && !(editor?.getText().trim()) && !attachments.length

  const close = async (discardIfEmpty = true) => {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    if (draft) {
      if (discardIfEmpty && isEmpty() && request.mode !== 'edit') await api.deleteDraft(draft.id).catch(() => undefined)
      else if (dirty.current) await save()
    }
    finish()
  }

  const discard = async () => {
    if (draft && !window.confirm(t('Delete this draft?'))) return
    if (saveTimer.current) clearTimeout(saveTimer.current)
    dirty.current = false
    if (draft) await api.deleteDraft(draft.id).catch(() => undefined)
    finish()
  }

  const addFiles = async (files: File[]) => {
    const added: DraftAttachment[] = []
    for (const f of files) {
      let p = ''
      try {
        p = window.octo.filePath(f)
      } catch {
        p = ''
      }
      if (p) added.push({ filename: f.name, path: p, size: f.size, mime: f.type || undefined })
      else {
        const staged = await api.stageAttachment(f.name || t('pasted-image.png'), new Uint8Array(await f.arrayBuffer()))
        added.push({ ...staged, mime: f.type || undefined })
      }
    }
    const big = added.find((a) => (a.size || 0) > 25 * 1024 * 1024)
    if (big) toast({ level: 'error', message: t('File {name} is over 25 MB — most servers will reject it.', { name: big.filename }) })
    setAttachments((a) => [...a, ...added])
  }

  const send = async (sendAt?: number, bypassAttachGuard = false) => {
    if (!draft) return
    const all = [...to, ...cc, ...bcc]
    if (!all.length) {
      toast({ level: 'error', message: t('Add at least one recipient') })
      return
    }
    if (!subject.trim() && !window.confirm(t('Send the message without a subject?'))) return
    const body = editor?.getText() || ''
    if (!bypassAttachGuard && settings?.attachmentGuard !== false) {
      const hit = detectForgottenAttachment(subject, body, attachments.length)
      if (hit) {
        setAttachGuard({ matched: hit.matched, sendAt })
        return
      }
    }
    setSending(true)
    try {
      if (saveTimer.current) clearTimeout(saveTimer.current)
      await api.saveDraft(collect())
      dirty.current = false
      const d = await api.sendDraft(draft.id, { sendAt, remindAt: remindAt ?? undefined })
      finish()
      const id = d.id
      const reopen = async () => {
        try {
          await api.cancelSend(id)
          useStore.getState().compose({ mode: 'edit', draftId: id, threadId: request.threadId, inline: request.inline })
        } catch (e) {
          toast({ level: 'error', message: errorText(e) })
        }
      }
      if (sendAt) toast({ level: 'success', message: t('Scheduled for {when}', { when: formatWhen(sendAt) }), action: { label: t('Undo'), run: () => void reopen() } })
      else toast({ level: 'info', message: settings?.undoSendSeconds ? t('Sending in {s} s…', { s: settings.undoSendSeconds }) : t('Sending…'), action: settings?.undoSendSeconds ? { label: t('Undo'), run: () => void reopen() } : undefined, ttl: (settings?.undoSendSeconds || 3) * 1000 })
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    } finally {
      setSending(false)
    }
  }

  const runAi = async (mode: string) => {
    if (!editor || !draft) return
    setAiBusy(true)
    try {
      if (mode === 'reply' && request.threadId) {
        const instr = await askText(t('What should the reply say? (optional)'), '', t('e.g. agree to Friday 10:00, ask about the budget'))
        editor.commands.setContent('')
        let acc = ''
        const r = await stream<{ text: string }>('aiDraftReply', [request.threadId, { instructions: instr || undefined }], (d) => {
          acc += d
          editor.commands.setContent(mdToHtml(acc), { emitUpdate: false })
        })
        editor.commands.setContent(mdToHtml(r.text))
      } else if (mode === 'compose') {
        const prompt = await askText(t('What should the message be about?'), '', t('e.g. thank them for the meeting and send a summary of what we agreed'))
        if (!prompt) return
        const accountId = identities.find((i) => i.email === from)?.account_id
        const r = await api.aiCompose(prompt, accountId)
        if (r.subject && !subject) setSubject(r.subject)
        editor.commands.setContent(mdToHtml(r.body))
      } else {
        const { from: a, to: b } = editor.state.selection
        const selected = a !== b ? editor.state.doc.textBetween(a, b, '\n') : ''
        const text = selected || editor.getText()
        if (!text.trim()) return
        let custom: string | undefined
        if (mode === 'custom') {
          custom = (await askText(t('How should the text change?'), '', t('e.g. add an apology for the delay'))) || undefined
          if (!custom) return
        }
        const r = await api.aiRewrite(text, mode as never, custom)
        if (selected) editor.chain().focus().insertContentAt({ from: a, to: b }, mdToHtml(r.text)).run()
        else editor.commands.setContent(mdToHtml(r.text))
      }
      dirty.current = true
      scheduleSave()
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    } finally {
      setAiBusy(false)
    }
  }

  const insertTemplate = async (tpl: Template) => {
    if (!editor) return
    try {
      const manual = tpl.placeholders.filter((p) => !/recipient|odbiorc|my |moje|^me\b/i.test(p))
      const values: Record<string, string> = {}
      for (const p of manual) {
        const v = await askText(t('Template “{name}”: {field}', { name: tpl.name, field: p }))
        if (v === null) return
        values[p] = v
      }
      await api.saveDraft({ ...collect(), template_id: tpl.id, placeholders: values, html: editor.getHTML() })
      const d = await api.getDraft(draft!.id)
      setSubject(d.subject)
      if (!to.length) setTo(d.to)
      editor.commands.setContent(stripSignatureHtml(d.html))
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
  }

  const aiItems: MenuItem[] = [
    ...(request.threadId && request.mode !== 'new' ? [{ label: t('Write a reply (AI)'), icon: <Sparkles size={14} />, onClick: () => void runAi('reply') }] : []),
    { label: t('Write from a prompt…'), icon: <Sparkles size={14} />, onClick: () => void runAi('compose') },
    { separator: true, label: '' },
    { label: t('Fix mistakes'), onClick: () => void runAi('proofread') },
    { label: t('Make shorter'), onClick: () => void runAi('shorter') },
    { label: t('Make longer'), onClick: () => void runAi('longer') },
    { label: t('More formal'), onClick: () => void runAi('formal') },
    { label: t('More friendly'), onClick: () => void runAi('friendly') },
    { label: t('Translate to English'), onClick: () => void runAi('english') },
    { label: t('Translate to Polish'), onClick: () => void runAi('polish') },
    { label: t('Custom instruction…'), onClick: () => void runAi('custom') },
  ]

  const activeIdentity = identities.find((i) => i.email.toLowerCase() === from.toLowerCase())
    || identities.find((i) => i.account_id === draft?.account_id && i.is_default)
    || identities.find((i) => i.account_id === draft?.account_id)
  const activeSignature = activeIdentity?.signature_id
    ? signatures.find((s) => s.id === activeIdentity.signature_id)
    : undefined
  const activeSignatureHtml = activeSignature?.html?.trim()
    ? DOMPurify.sanitize(activeSignature.html)
    : ''
  const signatureHasBlockHtml = activeSignature?.html
    ? /<(p|div|br|table|ul|ol|li|h[1-6])\b/i.test(activeSignature.html)
    : false

  const padX = request.inline ? 'px-5' : 'px-10 max-md:px-4'

  const body = (
    <div
      className={cx(
        'flex flex-col overflow-hidden bg-surface',
        standalone ? 'h-full' : cx('rounded-2xl border', dragOver ? 'border-accent' : 'border-line', request.inline ? 'shadow-sm' : 'h-full max-md:rounded-none max-md:border-0'),
      )}
      onDragOver={(e) => (e.preventDefault(), setDragOver(true))}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        void addFiles(Array.from(e.dataTransfer.files))
      }}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault()
          void send()
        }
        if (e.key === 'Escape') {
          e.stopPropagation()
          void close()
        }
      }}
    >
      {/* Spark-style minimal top action bar */}
      <div className={cx('flex items-center gap-1 py-2.5 pr-4', standalone ? 'titlebar-drag' : '', isMacStandalone ? 'pl-[78px]' : 'pl-4')}>
        {!standalone && (
          <IconButton size="sm" title={t('Close (saves the draft)')} onClick={() => void close()}><X size={15} /></IconButton>
        )}
        {!standalone && !request.inline && (
          <IconButton size="sm" title={expanded ? t('Shrink') : t('Expand')} onClick={() => setExpanded(!expanded)}>
            {expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </IconButton>
        )}
        <span className="ml-1 text-[11.5px] text-faint">
          {saving ? t('Saving…') : draft ? t('Saved') : <Spinner />}
        </span>

        <span className="flex-1" />

        <button
          type="button"
          title={t('AI: write and edit')}
          onClick={(e) => openMenu('ai', e.currentTarget)}
          className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[12.5px] font-semibold text-accent transition-colors hover:bg-accent-soft"
        >
          {aiBusy ? <Spinner className="h-3.5 w-3.5" /> : '+ai'}
        </button>
        <IconButton size="sm" title={t('Attach files')} onClick={async () => setAttachments([...attachments, ...(await window.octo.pickFiles())])}>
          <Paperclip size={15} />
        </IconButton>
        <IconButton size="sm" title={t('Insert free time slots')} onClick={() => setSlotsOpen(true)}>
          <CalendarClock size={15} />
        </IconButton>
        <IconButton
          size="sm"
          title={t('Templates')}
          onClick={async (e) => {
            const el = e.currentTarget
            setTemplates(await api.listTemplates())
            openMenu('tpl', el)
          }}
        >
          <FileText size={15} />
        </IconButton>
        <IconButton
          size="sm"
          title={remindAt ? t('I’ll remind you {when} if no one replies', { when: formatWhen(remindAt) }) : t('Remind me if no reply')}
          active={!!remindAt}
          onClick={(e) => (remindAt ? setRemindAt(null) : openMenu('remind', e.currentTarget))}
        >
          <AlarmClock size={15} />
        </IconButton>
        <IconButton
          size="sm"
          title={t('Send later')}
          disabled={sending || !draft}
          onClick={(e) => openMenu('send', e.currentTarget)}
        >
          <Clock size={15} />
        </IconButton>
        <IconButton size="sm" title={signature ? t('Turn off signature') : t('Turn on signature')} active={signature} onClick={() => setSignature(!signature)}>
          <Signature size={15} />
        </IconButton>
        <IconButton
          size="sm"
          title={pgpMode === 'encrypt' ? t('OpenPGP: Encrypt & sign') : pgpMode === 'sign' ? t('OpenPGP: Sign only') : t('OpenPGP encryption')}
          active={pgpMode !== 'off'}
          onClick={async (e) => {
            const el = e.currentTarget
            const recips = [...to, ...cc, ...bcc].map((a) => a.email)
            setPgpStatus(await api.pgpStatusForRecipients(from, recips))
            openMenu('pgp', el)
          }}
        >
          {pgpMode !== 'off' ? <Lock size={14} className="text-success" /> : <LockOpen size={14} />}
        </IconButton>

        <div className="mx-1.5 h-5 w-px bg-line/80" />

        <button
          type="button"
          onClick={(e) => identities.length > 1 && openMenu('from', e.currentTarget)}
          className={cx(
            'flex items-center gap-1.5 rounded-lg px-2 py-1 text-right transition-colors max-sm:hidden',
            identities.length > 1 ? 'hover:bg-hover' : 'cursor-default',
          )}
          title={from}
        >
          <div className="leading-tight">
            <div className="max-w-[200px] truncate text-[12px] font-medium text-fg">{from || activeIdentity?.email}</div>
            {activeIdentity?.name && (
              <div className="max-w-[200px] truncate text-[9.5px] uppercase tracking-wider text-faint">{activeIdentity.name}</div>
            )}
          </div>
          {identities.length > 1 && <ChevronsUpDown size={12} className="shrink-0 text-faint" />}
        </button>

        <Button
          variant="primary"
          size="sm"
          className="ml-1 rounded-lg px-3"
          disabled={sending || !draft}
          onClick={() => void send()}
          title={t('Send (Ctrl+Enter)')}
        >
          {sending ? <Spinner /> : <Send size={13} />}
          <span>{t('Send')}</span>
        </Button>
      </div>

      {/* Airy, borderless compose canvas */}
      <div
        className={cx('min-h-0 flex-1 overflow-y-auto pb-6 pt-3', padX, request.inline ? 'max-h-[480px]' : '')}
        onClick={() => editor?.commands.focus()}
      >
        <div onClick={(e) => e.stopPropagation()}>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t('Subject')}
            className="mb-1.5 w-full bg-transparent text-[21px] font-bold tracking-tight text-fg outline-none placeholder:text-faint/60"
          />
          <div className="relative mb-3">
            <RecipientInput
              label={t('To')}
              placeholder={showCc ? t('To') : `${t('To')}, ${t('Cc')}, ${t('Bcc')}`}
              value={to}
              onChange={setTo}
              autoFocus={request.mode === 'new' && !request.prefill?.to?.length}
              hideLabelWhenEmpty={!showCc}
            />
            {!showCc && (
              <button
                type="button"
                className="absolute right-0 top-1.5 text-[12px] text-faint transition-colors hover:text-fg"
                onClick={() => setShowCc(true)}
              >
                {t('Cc / Bcc')}
              </button>
            )}
            {showCc && <RecipientInput label={t('Cc')} value={cc} onChange={setCc} />}
            {showCc && <RecipientInput label={t('Bcc')} value={bcc} onChange={setBcc} />}
          </div>
        </div>

        <div className="min-h-[80px] text-[14px] leading-relaxed">
          <EditorContent editor={editor} />
        </div>

        {signature && activeSignatureHtml && (
          <div
            className="mt-5 select-none text-[13.5px] text-fg [&_a]:text-accent [&_a]:underline"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className={signatureHasBlockHtml ? undefined : 'whitespace-pre-wrap'}
              dangerouslySetInnerHTML={{ __html: activeSignatureHtml }}
            />
          </div>
        )}
        {(request.mode === 'reply' || request.mode === 'replyall' || request.mode === 'forward' || draft?.reply_to_message_id || draft?.forward_of_message_id) && (
          <div className="mt-4 select-none text-[12px] text-faint">{draft?.reply_kind === 'forward' || request.mode === 'forward' ? t('The forwarded message (with attachments) will be included') : t('The conversation history will be included as a quote')}</div>
        )}
      </div>

      {attachments.length > 0 && (
        <div className={cx('flex flex-wrap gap-1.5 border-t border-line/70 py-2', padX)}>
          {attachments.map((a, i) => (
            <span key={a.path + i} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2 py-1 text-[12px]">
              <FileText size={13} className="text-muted" /> {a.filename} {a.size ? <span className="text-faint">{fileSize(a.size)}</span> : null}
              <button onClick={() => setAttachments(attachments.filter((_, j) => j !== i))}><X size={12} /></button>
            </span>
          ))}
        </div>
      )}

      {/* Quiet bottom bar: formatting + reminder pill + trash */}
      <div className="flex items-center gap-1 border-t border-line/60 px-4 py-1.5">
        <div className="contents max-md:hidden">
          <Toolbar editor={editor} />
        </div>
        <span className="flex-1" />
        {remindAt && (
          <span className="mr-2 flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-[11.5px] font-medium text-accent max-md:hidden">
            <Clock size={12} /> {t('reminder {when}', { when: formatWhen(remindAt) })}
          </span>
        )}
        <IconButton size="sm" danger title={t('Delete draft')} onClick={() => void discard()}>
          <Trash2 size={15} />
        </IconButton>
      </div>

      <WhenMenu kind="send" anchor={menus?.which === 'send' ? menus : null} onClose={() => setMenus(null)} onPick={(ts) => void send(ts)} />
      <WhenMenu kind="remind" anchor={menus?.which === 'remind' ? menus : null} onClose={() => setMenus(null)} onPick={(ts) => (setRemindAt(ts), (dirty.current = true))} />
      <Menu items={aiItems} anchor={menus?.which === 'ai' ? menus : null} onClose={() => setMenus(null)} />
      <Menu
        items={identities.map((i) => ({
          label: i.name ? `${i.name} <${i.email}>` : i.email,
          hint: i.email.toLowerCase() === from.toLowerCase() ? '✓' : undefined,
          onClick: () => setFrom(i.email),
        }))}
        anchor={menus?.which === 'from' ? menus : null}
        onClose={() => setMenus(null)}
      />
      <Menu
        items={[
          {
            label: t('OpenPGP: Off'),
            hint: pgpMode === 'off' ? '✓' : undefined,
            onClick: () => {
              setPgpMode('off')
              if (draft) void api.setDraftPgpMode(draft.id, 'off')
            },
          },
          {
            label: t('Sign with OpenPGP'),
            hint: pgpMode === 'sign' ? '✓' : !pgpStatus.canSign ? t('No private key') : undefined,
            disabled: !pgpStatus.canSign,
            onClick: () => {
              setPgpMode('sign')
              if (draft) void api.setDraftPgpMode(draft.id, 'sign')
            },
          },
          {
            label: t('Encrypt & sign with OpenPGP'),
            hint: pgpMode === 'encrypt'
              ? '✓'
              : !pgpStatus.canEncrypt
                ? (pgpStatus.missingRecipients.length ? t('Missing key') : t('Add recipients'))
                : undefined,
            disabled: !pgpStatus.canEncrypt,
            onClick: () => {
              setPgpMode('encrypt')
              if (draft) void api.setDraftPgpMode(draft.id, 'encrypt')
            },
          },
        ]}
        anchor={menus?.which === 'pgp' ? menus : null}
        onClose={() => setMenus(null)}
      />
      <Menu
        items={templates.length ? templates.map((tpl) => ({ label: tpl.name, hint: tpl.subject || '', onClick: () => void insertTemplate(tpl) })) : [{ label: t('No templates — add them in Settings'), disabled: true }]}
        anchor={menus?.which === 'tpl' ? menus : null}
        onClose={() => setMenus(null)}
      />
      <FreeSlotsModal
        open={slotsOpen}
        onClose={() => setSlotsOpen(false)}
        onInsert={(html) => {
          editor?.chain().focus().insertContent(html).run()
        }}
      />
      <Modal open={!!attachGuard} onClose={() => setAttachGuard(null)} title={t('Forgotten attachment?')} width={440}>
        <div className="p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning">
              <Paperclip size={18} />
            </div>
            <div className="min-w-0 flex-1 text-[13.5px] leading-relaxed text-fg">
              {t('You wrote “{phrase}”, but no file is attached to this message.', { phrase: attachGuard?.matched || '' })}
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setAttachGuard(null)}>
              {t('Cancel')}
            </Button>
            <Button
              variant="soft"
              size="sm"
              onClick={() => {
                const pendingSendAt = attachGuard?.sendAt
                setAttachGuard(null)
                void send(pendingSendAt, true)
              }}
            >
              {t('Send anyway')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={async () => {
                setAttachGuard(null)
                const picked = await window.octo.pickFiles()
                if (picked.length) {
                  setAttachments((prev) => [...prev, ...picked])
                }
              }}
            >
              <Paperclip size={13} /> {t('Attach file…')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )

  if (standalone) {
    return <div className="h-full w-full">{body}</div>
  }
  if (request.inline) return <div className="anim-in">{body}</div>
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/25" onMouseDown={() => !isNarrow() && void close()}>
      <div
        className={cx('anim-in flex flex-col', expanded ? 'h-[92vh] w-[92vw]' : 'h-[78vh] w-[780px] max-w-[94vw]', 'max-md:h-full max-md:w-full max-md:max-w-none')}
        style={{ boxShadow: 'var(--shadow)' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {body}
      </div>
    </div>
  )
}
