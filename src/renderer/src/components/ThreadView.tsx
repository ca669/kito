import {
  AlarmClock, Archive, ArrowLeft, BellOff, Bookmark, CalendarCheck, CalendarX, Check, CheckSquare, ChevronDown, Clock, Coffee, Download, ExternalLink, Eye, FileText, FolderInput,
  Forward, Image as ImageIcon, Languages, Lock, Mail, MoreHorizontal, Paperclip, Pin, PinOff, Reply, ReplyAll, ShieldAlert, ShieldCheck, ShieldX, Sparkles,
  Star, StickyNote, Trash2, TriangleAlert, Undo2, X, Code2, Inbox,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PgpInspectResult } from '../../../core/pgp'
import { classifyAttachmentPreview } from '../../../shared/attachment-guard'
import { type OpenTalkConfig, resolveOpenTalkJoinUrl } from '../../../shared/opentalk'
import { matchesAutoAnalyzeSender, parseSummaryTodos } from '../../../shared/summary-todos'
import type { AttachmentInfo, MessageView, ThreadSummary, ThreadView as TV } from '../../../shared/types'
import { formatWhen } from '../../../shared/when'
import { api, errorText, stream } from '../lib/api'
import { displayName, fileSize, fullDate, listDate, mdToHtml } from '../lib/format'
import { useNarrow } from '../lib/narrow'
import { goBack, useStore } from '../lib/store'
import AttachmentPreviewModal from './AttachmentPreviewModal'
import Composer from './Composer'
import MessageFrame from './MessageFrame'
import { NoSelection } from './illustrations'
import { Avatar, Button, cx, Empty, IconButton, Menu, type MenuItem, Modal, Spinner } from './ui'
import { dateLocale, t, tp } from '../../../shared/i18n'

function useDark() {
  const [dark, setDark] = useState(document.documentElement.dataset.theme === 'dark')
  useEffect(() => {
    const o = new MutationObserver(() => setDark(document.documentElement.dataset.theme === 'dark'))
    o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => o.disconnect()
  }, [])
  return dark
}

function Attachments({ list }: { list: AttachmentInfo[] }) {
  const toast = useStore((s) => s.toast)
  const [previewId, setPreviewId] = useState<number | null>(null)
  const files = list.filter((a) => !a.inline)
  if (!files.length) return null
  const run = (p: Promise<unknown>) => p.catch((e) => toast({ level: 'error', message: errorText(e) }))
  return (
    <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
      {files.map((a) => {
        const canPreview = classifyAttachmentPreview(a.filename, a.mime) !== 'unsupported'
        return (
          <div key={a.id} className="group flex max-w-[280px] items-center gap-2 rounded-lg border border-line bg-surface-2 py-1.5 pl-2 pr-1">
            <FileText size={16} className="shrink-0 text-muted" />
            <button
              className="min-w-0 flex-1 text-left"
              title={canPreview ? t('Quick preview') : t('Open')}
              onClick={() => (canPreview ? setPreviewId(a.id) : void run(window.octo.openAttachment(a.id)))}
            >
              <div className="truncate text-[12.5px] font-medium">{a.filename}</div>
              <div className="text-[11px] text-muted">{fileSize(a.size)}</div>
            </button>
            {canPreview && (
              <IconButton size="sm" title={t('Quick preview')} onClick={() => setPreviewId(a.id)}>
                <Eye size={14} />
              </IconButton>
            )}
            <IconButton size="sm" title={t('Save as…')} onClick={() => void run(window.octo.saveAttachment(a.id))}><Download size={14} /></IconButton>
          </div>
        )
      })}
      {files.length > 1 && (
        <Button size="sm" variant="ghost" onClick={() => void run(window.octo.saveAllAttachments(files.map((f) => f.id)))}>
          <Download size={13} /> {t('Save all')}
        </Button>
      )}
      <AttachmentPreviewModal attachments={files} initialId={previewId} onClose={() => setPreviewId(null)} />
    </div>
  )
}

type Invite = Awaited<ReturnType<typeof api.parseInvite>>

function InviteCard({ messageId }: { messageId: number }) {
  const [info, setInfo] = useState<Invite | null>(null)
  const [busy, setBusy] = useState(false)
  const [applied, setApplied] = useState(false)
  const [openTalk, setOpenTalk] = useState<OpenTalkConfig>({ guestUrl: '', hostUrl: '', prompted: false })
  const toast = useStore((s) => s.toast)
  const accounts = useStore((s) => s.accounts)
  useEffect(() => {
    setApplied(false)
    void api.parseInvite(messageId).then(setInfo).catch(() => setInfo(null))
    void api.getOpenTalkConfig().then(setOpenTalk).catch(() => undefined)
  }, [messageId])
  if (!info) return null
  const i = info as unknown as Record<string, any>
  const myEmails = new Set(accounts.map((a) => a.email.toLowerCase()))
  const orgEmail = typeof i.organizer === 'string' ? i.organizer.toLowerCase() : i.organizer?.email?.toLowerCase() || ''
  const isOrganizer = Boolean(orgEmail && myEmails.has(orgEmail))
  const rsvp = async (r: 'ACCEPTED' | 'TENTATIVE' | 'DECLINED') => {
    setBusy(true)
    try {
      await api.rsvpInvite(messageId, r)
      toast({ level: 'success', message: t('Response sent to the organizer') })
      setInfo(await api.parseInvite(messageId))
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    setBusy(false)
  }
  const savePublish = async () => {
    setBusy(true)
    try {
      await api.saveInviteToCalendar(messageId)
      setApplied(true)
      toast({ level: 'success', message: t('Event added to calendar') })
      setInfo(await api.parseInvite(messageId))
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    setBusy(false)
  }
  const applyReply = async () => {
    setBusy(true)
    try {
      const ok = await api.applyInviteReply(messageId)
      if (ok) {
        setApplied(true)
        toast({ level: 'success', message: t('Attendee status updated in calendar') })
      } else {
        toast({ level: 'info', message: t('No matching event found in your calendar') })
      }
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    setBusy(false)
  }
  const applyCancel = async () => {
    setBusy(true)
    try {
      await api.applyInviteCancel(messageId)
      setApplied(true)
      toast({ level: 'success', message: t('Event removed from calendar') })
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    setBusy(false)
  }

  const method = String(i.method || '').toUpperCase()
  const cancelled = method === 'CANCEL'
  const isReply = method === 'REPLY'
  const isPublish = method === 'PUBLISH'
  const replies: { email: string; name?: string; status: string }[] = Array.isArray(i.replies) ? i.replies : []
  const primaryReplyStatus = replies[0]?.status?.toUpperCase() || ''
  const mine = String(i.existing_status || i.my_status || i.partstat || '').toUpperCase()

  const replyLabel = (status: string) => {
    const s = status.toUpperCase()
    if (s === 'ACCEPTED') return t('accepted')
    if (s === 'DECLINED') return t('declined')
    if (s === 'TENTATIVE') return t('responded maybe')
    return status
  }

  const iconTone = cancelled || (isReply && primaryReplyStatus === 'DECLINED')
    ? 'bg-danger/15 text-danger'
    : isReply && primaryReplyStatus === 'ACCEPTED'
      ? 'bg-success/15 text-success'
      : isReply && primaryReplyStatus === 'TENTATIVE'
        ? 'bg-warning/15 text-warning'
        : 'bg-accent-soft text-accent'

  return (
    <div className="mx-4 mb-3 rounded-xl border border-line bg-surface-2 p-3.5">
      <div className="flex items-start gap-3">
        <div className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-lg', iconTone)}>
          {cancelled || (isReply && primaryReplyStatus === 'DECLINED') ? <CalendarX size={20} /> : <CalendarCheck size={20} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold">
            {cancelled
              ? t('Cancelled: {title}', { title: i.summary || t('Invitation') })
              : isReply
                ? t('Response: {title}', { title: i.summary || t('Invitation') })
                : i.summary || t('Invitation')}
          </div>
          {isReply && replies.length > 0 && (
            <div className="mt-0.5 flex flex-wrap gap-1.5 text-[12.5px]">
              {replies.map((r) => (
                <span
                  key={r.email}
                  className={cx(
                    'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium',
                    r.status === 'ACCEPTED'
                      ? 'bg-success/15 text-success'
                      : r.status === 'DECLINED'
                        ? 'bg-danger/15 text-danger'
                        : 'bg-warning/15 text-warning',
                  )}
                >
                  {r.name || r.email} · {replyLabel(r.status)}
                </span>
              ))}
            </div>
          )}
          {i.start && <div className="mt-0.5 text-[12.5px] text-muted">{fullDate(Number(i.start))}{i.end ? ` – ${new Date(Number(i.end)).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' })}` : ''}</div>}
          {i.location && <div className="text-[12.5px] text-muted">{i.location}</div>}
          {!isReply && i.organizer && <div className="text-[12px] text-faint">{t('Organizer: {name}', { name: typeof i.organizer === 'string' ? i.organizer : i.organizer.name || i.organizer.email })}</div>}
          {i.conference_url && (() => {
            const join = resolveOpenTalkJoinUrl(i.conference_url, openTalk.guestUrl, openTalk.hostUrl)
            return (
              <button className="mt-1 text-[12.5px] text-accent underline" onClick={() => void window.octo.openExternal(join.url)}>
                {join.isHost ? t('Join as host') : t('Join meeting')}
              </button>
            )
          })()}
        </div>
      </div>
      {isReply && i.existing_event_id && (
        <div className="mt-2.5 flex items-center gap-2 text-[12px]">
          {i.reply_synced || applied ? (
            <span className="inline-flex items-center gap-1 text-success">
              <Check size={13} />
              {i.existing_calendar_name
                ? t('Updated in {calendar}', { calendar: i.existing_calendar_name })
                : t('Updated in calendar')}
            </span>
          ) : (
            <Button size="sm" variant="soft" disabled={busy} onClick={() => void applyReply()}>
              {busy && <Spinner className="h-3.5 w-3.5" />} {t('Update in calendar')}
            </Button>
          )}
        </div>
      )}
      {cancelled && i.existing_event_id && !applied && (
        <div className="mt-3 flex items-center gap-2">
          <Button size="sm" variant="danger" disabled={busy} onClick={() => void applyCancel()}>
            {busy && <Spinner className="h-3.5 w-3.5" />} {t('Remove from calendar')}
          </Button>
        </div>
      )}
      {isPublish && (
        <div className="mt-3 flex items-center gap-2 text-[12px]">
          {i.existing_event_id || applied ? (
            <span className="inline-flex items-center gap-1 text-success">
              <Check size={13} />
              {i.existing_calendar_name
                ? t('Saved in {calendar}', { calendar: i.existing_calendar_name })
                : t('Saved in calendar')}
            </span>
          ) : (
            <Button size="sm" variant="primary" disabled={busy} onClick={() => void savePublish()}>
              {busy && <Spinner className="h-3.5 w-3.5" />} {t('Add to calendar')}
            </Button>
          )}
        </div>
      )}
      {!cancelled && !isReply && !isPublish && !isOrganizer && (
        <div className="mt-3 flex items-center gap-2">
          {busy && <Spinner />}
          <Button size="sm" variant={mine === 'ACCEPTED' ? 'primary' : 'soft'} disabled={busy} onClick={() => void rsvp('ACCEPTED')}>{t('Yes')}</Button>
          <Button size="sm" variant={mine === 'TENTATIVE' ? 'primary' : 'soft'} disabled={busy} onClick={() => void rsvp('TENTATIVE')}>{t('Maybe')}</Button>
          <Button size="sm" variant={mine === 'DECLINED' ? 'primary' : 'soft'} disabled={busy} onClick={() => void rsvp('DECLINED')}>{t('No')}</Button>
          {mine && <span className="text-[12px] text-muted">{t('Your response: {status}', { status: ({ ACCEPTED: t('yes'), TENTATIVE: t('maybe'), DECLINED: t('no'), 'NEEDS-ACTION': t('none yet') } as Record<string, string>)[mine] || mine })}</span>}
        </div>
      )}
    </div>
  )
}

function MessageCard({
  m, open, onToggle, thread, allowRemote, onAllowRemote,
}: { m: MessageView; open: boolean; onToggle: () => void; thread: TV; allowRemote: boolean; onAllowRemote: (always: boolean) => void }) {
  const { compose, settings, toast } = useStore()
  const narrow = useNarrow()
  const dark = useDark()
  const [details, setDetails] = useState(false)
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  const [stats, setStats] = useState({ remoteCount: 0, trackers: 0 })
  const [translation, setTranslation] = useState<string | null>(null)
  const [source, setSource] = useState<string | null>(null)
  const [pgp, setPgp] = useState<PgpInspectResult | null>(null)
  const hasPgp = Boolean((m.text && m.text.includes('-----BEGIN PGP')) || (m.html && m.html.includes('-----BEGIN PGP')))
  useEffect(() => {
    if (!open || !hasPgp) {
      setPgp(null)
      return
    }
    let cancelled = false
    void api.inspectPgpMessage(m.id).then((res) => {
      if (!cancelled) setPgp(res)
    }).catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [open, hasPgp, m.id, m.body_state])
  const translate = async (target: string) => {
    setTranslation('')
    try {
      const r = await stream<{ text: string }>('aiTranslate', [m.id, target], (d) => setTranslation((t) => (t || '') + d))
      setTranslation(r.text)
    } catch (e) {
      setTranslation(null)
      toast({ level: 'error', message: errorText(e) })
    }
  }
  const items: MenuItem[] = [
    { label: t('Reply'), icon: <Reply size={14} />, onClick: () => compose({ mode: 'reply', messageId: m.id, threadId: thread.thread.thread_id }) },
    { label: t('Reply to all'), icon: <ReplyAll size={14} />, onClick: () => compose({ mode: 'replyall', messageId: m.id, threadId: thread.thread.thread_id }) },
    { label: t('Forward message'), icon: <Forward size={14} />, onClick: () => compose({ mode: 'forward', messageId: m.id, threadId: thread.thread.thread_id }) },
    { separator: true, label: '' },
    { label: t('Translate to Polish'), icon: <Languages size={14} />, onClick: () => void translate('polski') },
    { label: t('Translate to English'), icon: <Languages size={14} />, onClick: () => void translate('angielski') },
    { label: t('Mark message as unread'), icon: <Mail size={14} />, onClick: () => void api.markMessagesRead([m.id], false) },
    { label: t('Show source'), icon: <Code2 size={14} />, onClick: () => void api.messageSource(m.id).then(setSource).catch((e) => toast({ level: 'error', message: errorText(e) })) },
  ]
  const recipients = [...m.to, ...m.cc]
  const recipientSummary = recipients.slice(0, 2).map((a) => displayName(a)).join(', ') + (recipients.length > 2 ? ` +${recipients.length - 2}` : '')
  return (
    <div
      className={cx(
        'rounded-2xl border bg-surface transition-colors',
        open ? 'border-line shadow-[0_1px_3px_rgba(0,0,0,0.04)]' : 'border-line/80 hover:border-line',
      )}
      id={`msg-${m.id}`}
    >
      <div className={cx('flex cursor-default gap-2.5 px-4 max-md:px-3', open ? 'items-center py-3' : 'items-center py-2.5')} onClick={onToggle}>
        <Avatar addr={m.from} size={28} />
        <div className="min-w-0 flex-1">
          {open ? (
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[13px]">
              <span className={cx('truncate font-semibold text-fg', !m.seen && 'text-accent')}>{m.is_outgoing ? t('Me') : displayName(m.from)}</span>
              {recipients.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => (e.stopPropagation(), setDetails(!details))}
                  className="inline-flex items-center gap-0.5 truncate text-[12.5px] text-faint transition-colors hover:text-fg"
                >
                  <span>{t('to {names}', { names: '' }).trim()}</span>
                  <span className="text-accent hover:underline">{recipientSummary}</span>
                  <ChevronDown size={11} className="ml-0.5 shrink-0" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-baseline gap-2">
              <span className={cx('shrink-0 text-[13px] font-semibold text-fg', !m.seen && 'text-accent')}>{m.is_outgoing ? t('Me') : displayName(m.from)}</span>
              <span className="truncate text-[12.5px] text-muted">{m.snippet}</span>
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {m.attachments.some((a) => !a.inline) && <Paperclip size={13} className="text-faint" />}
          <span className="mr-1 shrink-0 text-[12px] text-faint" title={fullDate(m.date)}>{listDate(m.date)}</span>
          {open && (
            <>
              <IconButton size="sm" title={t('Reply')} onClick={() => compose({ mode: 'reply', messageId: m.id, threadId: thread.thread.thread_id })}><Reply size={15} /></IconButton>
              <IconButton size="sm" title={t('More')} onClick={(e) => setMenu({ x: e.clientX - 180, y: e.clientY + 10 })}><MoreHorizontal size={15} /></IconButton>
            </>
          )}
        </div>
      </div>
      {open && details && (
        <div className="selectable mx-4 mb-2 rounded-lg bg-surface-2 px-3 py-2 text-[12.5px] leading-relaxed text-muted">
          <div><b>{t('From:')}</b> {m.from.name} &lt;{m.from.email}&gt;</div>
          {m.to.length > 0 && <div><b>{t('To:')}</b> {m.to.map((a) => (a.name ? `${a.name} <${a.email}>` : a.email)).join(', ')}</div>}
          {m.cc.length > 0 && <div><b>{t('Cc:')}</b> {m.cc.map((a) => a.email).join(', ')}</div>}
          {m.bcc.length > 0 && <div><b>{t('Bcc:')}</b> {m.bcc.map((a) => a.email).join(', ')}</div>}
          {m.reply_to.length > 0 && <div><b>{t('Reply to:')}</b> {m.reply_to.map((a) => a.email).join(', ')}</div>}
          <div><b>{t('Date:')}</b> {fullDate(m.date)}</div>
        </div>
      )}
      {open && (
        <>
          {stats.remoteCount > 0 && !allowRemote && (
            <div className="mx-4 mb-2 flex items-center gap-2 rounded-lg bg-surface-2 px-3 py-1.5 text-[12.5px] text-muted">
              <ImageIcon size={14} /> {t('Remote images are blocked ({n}).', { n: stats.remoteCount })}{stats.trackers > 0 && ' ' + tp(stats.trackers, 'Removed {n} tracking pixel.', 'Removed {n} tracking pixels.')}
              <span className="flex-1" />
              <button className="text-accent hover:underline" onClick={() => onAllowRemote(false)}>{t('Show')}</button>
              <button className="text-accent hover:underline" onClick={() => onAllowRemote(true)}>{t('Always from this sender')}</button>
            </div>
          )}
          {m.calendar_part && <InviteCard messageId={m.id} />}
          {pgp && pgp.kind !== 'none' && (
            <div
              className={cx(
                'mx-4 mb-2 flex flex-wrap items-center gap-2 rounded-lg border px-3 py-1.5 text-[12px]',
                pgp.error || pgp.signature === 'invalid'
                  ? 'border-danger/30 bg-danger/10 text-danger'
                  : pgp.signature === 'unknown-key'
                    ? 'border-warning/30 bg-warning/10 text-warning'
                    : 'border-success/30 bg-success/10 text-success',
              )}
            >
              {pgp.kind === 'encrypted' ? <Lock size={13} /> : pgp.signature === 'valid' ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
              <span className="font-medium">
                {pgp.kind === 'encrypted' ? t('OpenPGP encrypted') : t('OpenPGP signed')}
              </span>
              {pgp.signature === 'valid' && pgp.signer && (
                <span>· {t('Valid signature from {signer}', { signer: pgp.signer })}</span>
              )}
              {pgp.signature === 'unknown-key' && pgp.signer && (
                <span>· {t('Signed by unknown key ({id})', { id: pgp.signer })}</span>
              )}
              {pgp.signature === 'invalid' && <span>· {t('Invalid PGP signature')}</span>}
              {pgp.error && <span>· {pgp.error}</span>}
            </div>
          )}
          <div className="px-2 pb-2">
            {pgp && pgp.decryptedText !== undefined ? (
              <div className="selectable whitespace-pre-wrap px-3 py-2 text-[14px] leading-relaxed text-fg">{pgp.decryptedText}</div>
            ) : m.body_state === 1 || m.html || m.text ? (
              <MessageFrame
                message={m}
                allowRemote={allowRemote}
                blockTrackers={settings?.blockTrackers !== false}
                dark={dark}
                onStats={setStats}
                onMailto={(addr) => compose({ mode: 'new', prefill: { to: [addr] } })}
              />
            ) : (
              <div className="flex items-center gap-2 px-3 py-4 text-muted"><Spinner /> {t('Loading the message…')}</div>
            )}
          </div>
          {translation !== null && (
            <div className="mx-4 mb-3 rounded-lg border border-line bg-accent-soft/40 px-3 py-2">
              <div className="mb-1 flex items-center gap-1.5 text-[12px] font-medium text-accent"><Languages size={13} /> {t('Translation')} {translation === '' && <Spinner className="h-3 w-3" />}
                <span className="flex-1" /><button onClick={() => setTranslation(null)}><X size={13} /></button></div>
              <div className="selectable whitespace-pre-wrap text-[13.5px]">{translation}</div>
            </div>
          )}
          <Attachments list={m.attachments} />
        </>
      )}
      <Menu items={items} anchor={menu} onClose={() => setMenu(null)} />
      <Modal open={source !== null} onClose={() => setSource(null)} title={t('Message source')} width={900}>
        <pre className="selectable whitespace-pre-wrap break-all p-4 font-mono text-[11.5px]">{source}</pre>
      </Modal>
    </div>
  )
}

function QuickReplies({ threadId, messageId }: { threadId: number; messageId: number }) {
  const [list, setList] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const { compose, toast } = useStore()
  useEffect(() => setList(null), [threadId])
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="soft" onClick={() => compose({ mode: 'reply', messageId, threadId })}><Reply size={14} /> {t('Reply')}</Button>
      <Button variant="soft" onClick={() => compose({ mode: 'replyall', messageId, threadId })}><ReplyAll size={14} /> {t('Reply all')}</Button>
      <Button variant="soft" onClick={() => compose({ mode: 'forward', messageId, threadId })}><Forward size={14} /> {t('Forward')}</Button>
      {list === null ? (
        <Button
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              setList(await api.aiQuickReplies(threadId))
            } catch (e) {
              toast({ level: 'error', message: errorText(e) })
            }
            setBusy(false)
          }}
        >
          {busy ? <Spinner /> : <Sparkles size={14} className="text-accent" />} {t('Quick replies')}
        </Button>
      ) : (
        list.map((q) => (
          <button key={q} className="rounded-full border border-accent/40 bg-accent-soft/50 px-3 py-1 text-[12.5px] text-accent hover:bg-accent-soft" onClick={() => compose({ mode: 'reply', messageId, threadId, prefill: { html: `<p>${q.replace(/</g, '&lt;')}</p>` } })}>
            {q}
          </button>
        ))
      )}
    </div>
  )
}

export default function ThreadView() {
  const s = useStore()
  const narrow = useNarrow()
  const { selected, act, composer, settings, toast } = s
  const [data, setData] = useState<TV | null>(null)
  const [openIds, setOpenIds] = useState<Set<number>>(new Set())
  const [allowRemote, setAllowRemote] = useState(false)
  const [more, setMore] = useState<{ x: number; y: number } | null>(null)
  const [summaryFor, setSummaryFor] = useState<number | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const loadedFor = useRef<number | null>(null)

  const load = useCallback(async (id: number, first: boolean) => {
    const tv = await api.getThread(id)
    if (useStore.getState().selected !== id) return
    setData(tv)
    if (!tv) return
    if (first) {
      const msgs = tv.messages
      const toOpen = new Set<number>(msgs.filter((m) => !m.seen).map((m) => m.id))
      if (msgs.length) toOpen.add(msgs[msgs.length - 1].id)
      setOpenIds(toOpen)
      const sender = tv.thread.from.email
      const always = (await api.getKV(`allowImages:${sender}`, false)) as boolean
      const st = useStore.getState().settings
      const mode = st?.loadRemoteImages || 'contacts'
      setAllowRemote(mode === 'always' || always || (mode === 'contacts' && !tv.thread.is_new_sender && tv.thread.category === 'people'))
      const shouldAuto =
        Boolean(st) &&
        st!.ai.provider !== 'off' &&
        (st!.ai.autoSummaries || matchesAutoAnalyzeSender(sender, st!.ai.autoAnalyzeSenders))
      const alreadySummarized = shouldAuto ? true : await api.aiHasSummary(tv.thread.thread_id).catch(() => false)
      setSummaryFor(alreadySummarized ? tv.thread.thread_id : null)
      // long conversations jump to the newest message; short ones keep the header (subject, banners) in view
      if (msgs.length > 2) setTimeout(() => scrollRef.current?.querySelector(`#msg-${[...toOpen].pop()}`)?.scrollIntoView({ block: 'start' }), 50)
      else scrollRef.current?.scrollTo({ top: 0 })
    }
    if (tv.messages.some((m) => m.body_state !== 1)) {
      try {
        const full = await api.fetchThreadBodies(id)
        if (full && useStore.getState().selected === id) setData(full)
      } catch (e) {
        toast({ level: 'error', message: t('Couldn’t load the message: {error}', { error: errorText(e) }) })
      }
    }
    if (first && useStore.getState().settings?.markReadOnOpen !== false) {
      const unread = tv.messages.filter((m) => !m.seen).map((m) => m.id)
      if (unread.length) setTimeout(() => {
        if (useStore.getState().selected === id) void api.markMessagesRead(unread, true)
      }, 600)
    }
  }, [])

  useEffect(() => {
    if (!selected) {
      setData(null)
      return
    }
    const first = loadedFor.current !== selected
    loadedFor.current = selected
    if (first) setData(null)
    void load(selected, first)
  }, [selected])

  useEffect(() => {
    return window.octo.on('core-event', (e: { type: string; threadIds?: number[] }) => {
      const id = useStore.getState().selected
      if (!id) return
      if (e.type === 'mailbox-changed' || e.type === 'drafts-changed' || (e.type === 'thread-changed' && e.threadIds?.includes(id))) void load(id, false)
    })
  }, [load])

  const thread = data?.thread
  const ids = thread ? [thread.thread_id] : []
  const lastIncoming = useMemo(() => data?.messages.filter((m) => !m.is_outgoing).pop() || data?.messages[data.messages.length - 1], [data])
  const hasUnsub = data?.messages.some((m) => m.list_unsubscribe)

  if (!selected) {
    return (
      <div className="flex h-full min-w-0 flex-1 flex-col bg-bg">
        <div className="titlebar-drag h-14 shrink-0" />
        <Empty icon={<NoSelection />} title={t('Select a conversation')} hint={<span>{t('Shortcuts:')} <b>J/K</b> {t('navigate')} · <b>E</b> {t('done')} · <b>R</b> {t('reply')} · <b>H</b> {t('snooze')} · <b>Ctrl+K</b> {t('commands')}</span>} />
      </div>
    )
  }
  if (!data || !thread) return <div className="flex h-full items-center justify-center text-muted"><Spinner /></div>

  const moreItems: MenuItem[] = [
    { label: thread.set_aside ? t('Back to Inbox') : t('Set aside'), icon: <Coffee size={14} />, onClick: () => void act(thread.set_aside ? 'unaside' : 'aside', ids) },
    { label: thread.priority ? t('Remove priority') : t('Priority'), icon: <Star size={14} />, onClick: () => void act(thread.priority ? 'unpriority' : 'priority', ids) },
    { label: thread.muted ? t('Unmute') : t('Mute conversation'), icon: <BellOff size={14} />, onClick: () => void act(thread.muted ? 'unmute' : 'mute', ids) },
    { label: t('Mark as unread'), icon: <Mail size={14} />, onClick: () => void act('unread', ids) },
    { label: t('Move to Inbox'), icon: <Inbox size={14} />, onClick: () => void act('moveToInbox', ids) },
    { label: t('Spam'), icon: <TriangleAlert size={14} />, onClick: () => void act('spam', ids) },
    { separator: true, label: '' },
    { label: t('Block {email}', { email: thread.from.email }), icon: <ShieldX size={14} />, danger: true, onClick: () => void s.senders('block', [thread.from.email]) },
  ]

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-bg">
      <div className="titlebar-drag flex h-12 shrink-0 items-center gap-0.5 bg-bg px-4 max-md:px-2">
        {narrow && <IconButton size="sm" title={t('Back to list')} onClick={goBack}><ArrowLeft size={17} /></IconButton>}
        <IconButton size="sm" title={t('Done (E)')} onClick={() => void act('archive', ids)}><Check size={16} /></IconButton>
        <IconButton size="sm" danger title={t('Move to Trash (#)')} onClick={() => void act('trash', ids)}><Trash2 size={15} /></IconButton>
        <IconButton size="sm" title={thread.pinned ? t('Unpin (S)') : t('Pin (S)')} active={thread.pinned} onClick={() => void act(thread.pinned ? 'unpin' : 'pin', ids)}>{thread.pinned ? <PinOff size={15} /> : <Pin size={15} />}</IconButton>
        <IconButton size="sm" title={t('Snooze (H)')} active={!!thread.snoozed_until} onClick={() => useStore.setState({ snoozeFor: ids, pickerMode: 'snooze' })}><Clock size={15} /></IconButton>
        <IconButton size="sm" title={t('Set a reminder')} active={!!thread.reminder_at} onClick={() => useStore.setState({ snoozeFor: ids, pickerMode: 'remind' })}><AlarmClock size={15} /></IconButton>
        <IconButton
          size="sm"
          title={t('Create task or ticket (T)')}
          onClick={() =>
            useStore.setState({
              taskFor: {
                threadId: thread.thread_id,
                subject: thread.subject || '',
                from: thread.from.name ? `${thread.from.name} <${thread.from.email}>` : thread.from.email,
                snippet: thread.snippet || '',
              },
            })
          }
        >
          <CheckSquare size={15} />
        </IconButton>
        <IconButton
          size="sm"
          title={t('Private note (N)')}
          active={!!thread.note || s.noteEditingFor === thread.thread_id}
          onClick={() => useStore.setState({ noteEditingFor: s.noteEditingFor === thread.thread_id ? null : thread.thread_id })}
        >
          <StickyNote size={15} />
        </IconButton>
        <IconButton size="sm" title={t('Move (V)')} onClick={() => useStore.setState({ moveFor: ids })}><FolderInput size={15} /></IconButton>
        <button
          type="button"
          title={t('Summarize')}
          onClick={() => setSummaryFor(summaryFor === thread.thread_id ? null : thread.thread_id)}
          className={cx(
            'inline-flex h-7 items-center rounded-lg px-2 text-[12.5px] font-semibold transition-colors',
            summaryFor === thread.thread_id ? 'bg-accent-soft text-accent' : 'text-accent hover:bg-accent-soft',
          )}
        >
          +ai
        </button>
        <IconButton size="sm" title={t('More')} onClick={(e) => setMore({ x: e.clientX, y: e.clientY + 12 })}><MoreHorizontal size={15} /></IconButton>
        <span className="flex-1" />
        {thread.snoozed_until && <span className="mr-2 flex max-md:hidden items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11.5px] text-muted"><Clock size={12} /> {formatWhen(thread.snoozed_until)} <button title={t('Cancel snooze')} onClick={() => void act('unsnooze', ids)}><Undo2 size={12} /></button></span>}
        {thread.reminder_at && <span className="mr-2 flex max-md:hidden items-center gap-1 rounded-full bg-surface px-2.5 py-0.5 text-[11.5px] text-muted"><AlarmClock size={12} /> {formatWhen(thread.reminder_at)} <button title={t('Remove reminder')} onClick={() => void act('unremind', ids)}><X size={12} /></button></span>}
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-1 max-md:px-2.5 max-md:py-2">
        <div className="mx-auto max-w-[920px]">
          <div className="mb-2.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1 px-0.5">
            <h1 className="selectable text-[16px] font-semibold leading-snug tracking-tight text-fg">{thread.subject}</h1>
            <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
              <span
                className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 font-medium text-muted ring-1 ring-line/80"
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ background: `var(--${thread.category || 'people'})` }} />
                {({ people: t('People'), notification: t('Notifications'), newsletter: t('Newsletters') } as Record<string, string>)[thread.category || 'people']}
              </span>
              {thread.labels.map((l) => <span key={l} className="rounded-full bg-surface px-2 py-0.5 text-muted ring-1 ring-line/80">{l}</span>)}
            </div>
          </div>
          {summaryFor === thread.thread_id && <AutoSummary thread={thread} onClose={() => setSummaryFor(null)} />}
          {(thread.note || s.noteEditingFor === thread.thread_id) && (
            <ThreadNoteCard
              threadId={thread.thread_id}
              note={thread.note}
              editing={s.noteEditingFor === thread.thread_id}
              onEdit={(on) => useStore.setState({ noteEditingFor: on ? thread.thread_id : null })}
            />
          )}

          {thread.is_new_sender && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2.5">
              <ShieldCheck size={18} className="shrink-0 text-warning" />
              <div className="min-w-[180px] flex-1 text-[13px]"><b>{thread.from.email}</b> {t('is writing to you for the first time.')}</div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="primary" onClick={() => void s.senders('accept', [thread.from.email])}>{t('Accept')}</Button>
                <Button size="sm" variant="soft" onClick={() => void s.senders('accept', ['@' + thread.from.email.split('@')[1]])}>{t('Accept domain')}</Button>
                <Button size="sm" variant="danger" onClick={() => void s.senders('block', [thread.from.email])}>{t('Block address')}</Button>
              </div>
            </div>
          )}
          {hasUnsub && thread.category !== 'people' && (
            <div className="mb-3 flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2">
              <Archive size={16} className="text-muted" />
              <div className="flex-1 text-[13px] text-muted">{t('This message is from a mailing list.')}</div>
              <Button size="sm" variant="soft" onClick={() => void act('unsubscribe', ids)}>{t('Unsubscribe')}</Button>
            </div>
          )}

          <div className="flex flex-col gap-2.5">
            {data.messages.map((m) => (
              <MessageCard
                key={m.id}
                m={m}
                thread={data}
                open={openIds.has(m.id)}
                allowRemote={allowRemote}
                onAllowRemote={(always) => {
                  setAllowRemote(true)
                  if (always) void api.setKV(`allowImages:${m.from.email}`, true)
                }}
                onToggle={() => {
                  const n = new Set(openIds)
                  if (n.has(m.id)) n.delete(m.id)
                  else n.add(m.id)
                  setOpenIds(n)
                }}
              />
            ))}
            {data.drafts
              .filter((d) => !(composer?.draftId === d.id))
              .map((d) => (
                <div key={d.id} className="flex items-center gap-3 rounded-xl border border-dashed border-danger/40 bg-surface px-4 py-3">
                  <Eye size={16} className="text-danger" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12.5px] font-medium text-danger">{d.status === 'scheduled' ? t('Scheduled send: {when}', { when: d.send_at ? formatWhen(d.send_at) : '' }) : d.status === 'failed' ? t('Sending failed: {error}', { error: d.error || '' }) : t('Draft')}</div>
                    <div className="truncate text-[13px] text-muted">{(d.text || d.html.replace(/<[^>]+>/g, ' ')).slice(0, 160)}</div>
                  </div>
                  {d.status === 'scheduled' && <Button size="sm" onClick={() => void api.cancelSend(d.id).catch((e) => toast({ level: 'error', message: errorText(e) }))}>{t('Cancel sending')}</Button>}
                  <Button size="sm" onClick={() => s.compose({ mode: 'edit', draftId: d.id, threadId: thread.thread_id, inline: !(settings?.composeInDialog ?? true) })}>{t('Edit')}</Button>
                  <IconButton danger title={t('Delete')} onClick={() => void api.deleteDraft(d.id)}><Trash2 size={15} /></IconButton>
                </div>
              ))}
          </div>

          <div className="mt-4 pb-10">
            {composer?.inline && composer.threadId === thread.thread_id ? (
              <Composer key={composer.key} request={composer} />
            ) : (
              lastIncoming && <QuickReplies threadId={thread.thread_id} messageId={lastIncoming.id} />
            )}
          </div>
        </div>
      </div>
      <Menu items={moreItems} anchor={more} onClose={() => setMore(null)} />
    </div>
  )
}

function AutoSummary({ thread, onClose }: { thread: ThreadSummary; onClose: () => void }) {
  const threadId = thread.thread_id
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(true)
  const [added, setAdded] = useState<Record<string, number>>({})
  const { toast, setView } = useStore()

  const syncAdded = useCallback(async () => {
    try {
      const all = await api.listTodos('all')
      const map: Record<string, number> = {}
      for (const it of all) {
        if (it.thread_id === threadId) {
          map[it.title.trim().toLowerCase()] = it.id
        }
      }
      setAdded(map)
    } catch {
      /* ignore */
    }
  }, [threadId])

  const run = useCallback(async (force: boolean) => {
    setBusy(true)
    setText('')
    try {
      const r = await stream<{ text: string }>('aiSummarize', [threadId, force], (d) => setText((t) => t + d))
      setText(r.text)
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
      onClose()
    }
    setBusy(false)
    void syncAdded()
  }, [threadId, syncAdded])

  useEffect(() => {
    void run(false)
    return window.octo.on('core-event', (ev: { type: string }) => {
      if (ev.type === 'todos-changed') {
        void syncAdded()
      }
    })
  }, [run, syncAdded])

  const parsed = useMemo(() => (busy ? { body: text, todos: [] } : parseSummaryTodos(text)), [text, busy])

  const toggleAddTodo = async (item: string) => {
    const key = item.trim().toLowerCase()
    const existingId = added[key]
    try {
      if (existingId) {
        await api.deleteTodo(existingId)
        setAdded((prev) => {
          const next = { ...prev }
          delete next[key]
          return next
        })
        toast({ level: 'info', message: t('Removed from To-Do list') })
      } else {
        const created = await api.addTodo({
          title: item,
          thread_id: thread.thread_id,
          thread_subject: thread.subject,
          from_email: thread.from.email,
        })
        setAdded((prev) => ({ ...prev, [key]: created.id }))
        toast({
          level: 'success',
          message: t('Added to To-Do list'),
          action: { label: t('Open'), run: () => setView('todos') },
        })
      }
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
  }

  return (
    <div className="anim-in mb-3 rounded-xl border border-accent/30 bg-accent-soft/50 px-4 py-3">
      <div className="mb-1 flex items-center gap-1.5 text-[12.5px] font-semibold text-accent">
        <Sparkles size={14} /> {t('Summary')} {busy && <Spinner className="h-3.5 w-3.5" />}
        <span className="flex-1" />
        {!busy && <button className="font-normal hover:underline" onClick={() => void run(true)}>{t('Refresh')}</button>}
        <button onClick={onClose}><X size={14} /></button>
      </div>
      <div
        className="ai-text selectable text-[13.5px] leading-relaxed"
        dangerouslySetInnerHTML={{ __html: mdToHtml(parsed.body || text || '…') }}
      />
      {!busy && parsed.todos.length > 0 && (
        <div className="mt-3 border-t border-accent/20 pt-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-fg">
            <CheckSquare size={13} className="text-accent" />
            <span>{t('To do')}</span>
            <span className="font-normal text-muted">· {t('Mark to add to your To-Do list')}</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {parsed.todos.map((item) => {
              const isAdded = Boolean(added[item.trim().toLowerCase()])
              return (
                <div
                  key={item}
                  className={cx(
                    'group flex items-start gap-2.5 rounded-lg border px-2.5 py-1.5 transition-colors',
                    isAdded
                      ? 'border-accent/40 bg-accent-soft/70'
                      : 'border-line/80 bg-surface/80 hover:border-accent/40',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => void toggleAddTodo(item)}
                    title={isAdded ? t('Remove from To-Do list') : t('Add to To-Do list')}
                    className={cx(
                      'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md transition-colors',
                      isAdded
                        ? 'text-accent'
                        : 'text-faint hover:bg-hover hover:text-accent',
                    )}
                  >
                    <Bookmark size={14} className={isAdded ? 'fill-current' : ''} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleAddTodo(item)}
                    className="min-w-0 flex-1 text-left text-[13px] leading-snug text-fg"
                  >
                    {item}
                  </button>
                  {isAdded && (
                    <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-medium text-accent ring-1 ring-accent/25">
                      {t('In To-Do')}
                    </span>
                  )}
                  <IconButton
                    size="sm"
                    title={t('Send to task integration…')}
                    onClick={() =>
                      useStore.setState({
                        taskFor: {
                          threadId: thread.thread_id,
                          subject: item,
                          from: thread.from.name ? `${thread.from.name} <${thread.from.email}>` : thread.from.email,
                          snippet: thread.subject ? `${t('From email:')} ${thread.subject}` : '',
                        },
                      })
                    }
                  >
                    <ExternalLink size={13} />
                  </IconButton>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function ThreadNoteCard({
  threadId,
  note,
  editing,
  onEdit,
}: {
  threadId: number
  note: string | null
  editing: boolean
  onEdit: (on: boolean) => void
}) {
  const toast = useStore((s) => s.toast)
  const [text, setText] = useState(note || '')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setText(note || '')
  }, [threadId, note])

  const save = async (nextVal = text) => {
    setSaving(true)
    try {
      const res = await api.setThreadNote(threadId, nextVal)
      onEdit(false)
      if (res.message) {
        toast({ level: 'success', message: res.message })
      }
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="anim-in mb-3 rounded-xl border border-warning/35 bg-warning/10 px-4 py-2.5">
      <div className="mb-1 flex items-center gap-1.5 text-[12px] font-semibold text-warning">
        <StickyNote size={13} />
        <span>{t('Private note')}</span>
        <span className="font-normal text-muted">· {t('Only visible to you')}</span>
        <span className="flex-1" />
        {!editing && (
          <button type="button" className="font-normal text-muted hover:text-fg" onClick={() => onEdit(true)}>
            {t('Edit')}
          </button>
        )}
        {note && !editing && (
          <button type="button" className="ml-2 font-normal text-muted hover:text-danger" onClick={() => void save('')}>
            {t('Remove')}
          </button>
        )}
      </div>
      {editing ? (
        <div className="mt-1.5 flex flex-col gap-2">
          <textarea
            autoFocus
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault()
                void save()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                setText(note || '')
                onEdit(false)
              }
            }}
            placeholder={t('Add context, phone call notes, tracking numbers…')}
            className="w-full resize-none rounded-lg border border-line bg-surface px-3 py-2 text-[13px] text-fg outline-none placeholder:text-faint focus:border-accent"
          />
          <div className="flex items-center gap-2">
            <Button size="sm" variant="primary" disabled={saving} onClick={() => void save()}>
              {saving && <Spinner className="h-3.5 w-3.5" />} {t('Save note')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setText(note || '')
                onEdit(false)
              }}
            >
              {t('Cancel')}
            </Button>
            {note && (
              <Button size="sm" variant="ghost" className="ml-auto text-danger" disabled={saving} onClick={() => void save('')}>
                {t('Remove')}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div
          className="selectable cursor-pointer whitespace-pre-wrap text-[13px] leading-relaxed text-fg"
          onClick={() => onEdit(true)}
        >
          {note}
        </div>
      )}
    </div>
  )
}

