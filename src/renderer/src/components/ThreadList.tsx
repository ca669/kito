import { useVirtualizer } from '@tanstack/react-virtual'
import {
  AlarmClock, Archive, Bell, BellOff, Check, CheckSquare, ChevronDown, ChevronRight, Circle, Clock, Coffee, Flag, FolderInput, Inbox, MailOpen, Mail, Newspaper,
  Paperclip, PenLine, Pin, PinOff, RefreshCw, Search, ShieldCheck, ShieldX, SlidersHorizontal, Star, StickyNote, Trash2, TriangleAlert, Users, X,
} from 'lucide-react'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import type { Category, ThreadSummary } from '../../../shared/types'
import { dayHeader, displayName, listDate } from '../lib/format'
import { useStore } from '../lib/store'
import DraftList from './DraftList'
import DrawerButton from './DrawerButton'
import { InboxZero, NoResults } from './illustrations'
import SearchBar from './SearchBar'
import { Avatar, cx, Empty, IconButton, Menu, type MenuItem, Spinner } from './ui'
import { t, tp } from '../../../shared/i18n'

type Row =
  | { kind: 'header'; key: string; label: string; count?: number }
  | { kind: 'thread'; key: string; t: ThreadSummary; nested?: boolean }
  | { kind: 'group'; key: string; category: Category; threads: ThreadSummary[] }
  | { kind: 'banner'; key: string; count: number }

const CAT_META: Record<Category, { label: string; icon: React.ReactNode; color: string }> = {
  people: { label: t('People'), icon: <Users size={15} />, color: 'var(--people)' },
  notification: { label: t('Notifications'), icon: <Bell size={15} />, color: 'var(--notification)' },
  newsletter: { label: t('Newsletters'), icon: <Newspaper size={15} />, color: 'var(--newsletter)' },
}

function buildRows(threads: ThreadSummary[], smart: boolean, groupCats: Set<Category>, expanded: Set<Category>, newSenders: number): Row[] {
  const rows: Row[] = []
  if (newSenders > 0) rows.push({ kind: 'banner', key: 'banner', count: newSenders })
  let rest = threads
  if (smart) {
    const top = threads.filter((t) => t.pinned || t.priority)
    if (top.length) {
      rows.push({ kind: 'header', key: 'h-top', label: t('Priority & pinned'), count: top.length })
      for (const t of top) rows.push({ kind: 'thread', key: `t${t.thread_id}`, t })
    }
    rest = threads.filter((t) => !t.pinned && !t.priority)
  }
  const placed = new Set<Category>()
  let lastHeader = ''
  for (const t of rest) {
    const h = dayHeader(t.last_date)
    const cat = (t.category || 'people') as Category
    if (smart && groupCats.has(cat)) {
      if (placed.has(cat)) continue
      placed.add(cat)
      if (h !== lastHeader) {
        rows.push({ kind: 'header', key: `h-${h}`, label: h })
        lastHeader = h
      }
      const members = rest.filter((x) => (x.category || 'people') === cat)
      rows.push({ kind: 'group', key: `g-${cat}`, category: cat, threads: members })
      if (expanded.has(cat)) for (const m of members) rows.push({ kind: 'thread', key: `t${m.thread_id}`, t: m, nested: true })
      continue
    }
    if (h !== lastHeader) {
      rows.push({ kind: 'header', key: `h-${h}`, label: h })
      lastHeader = h
    }
    rows.push({ kind: 'thread', key: `t${t.thread_id}`, t })
  }
  return rows
}

function useMailboxHeader(): { title: string; subtitle?: string; accountId?: number } {
  const { mailbox, folders, smartFolders, accounts, accountFilter, settings } = useStore()
  const acc = accounts.find((a) => a.id === accountFilter)
  switch (mailbox.kind) {
    case 'smart':
      return {
        title: acc ? (acc.label?.trim() || acc.email) : (settings?.smartInbox === false ? t('Inbox') : t('Smart Inbox')),
        subtitle: acc ? (settings?.smartInbox === false ? t('Inbox') : t('Smart Inbox')) : t('All accounts'),
        accountId: acc?.id,
      }
    case 'category':
      return { title: CAT_META[mailbox.category].label, subtitle: t('Smart Inbox'), accountId: acc?.id }
    case 'unified': {
      const label = ({ inbox: t('Inbox'), sent: t('Sent'), drafts: t('Drafts (server)'), archive: t('Archive'), trash: t('Trash'), junk: t('Spam'), all: t('All mail') } as Record<string, string>)[mailbox.role] || mailbox.role
      return { title: label, subtitle: t('All accounts'), accountId: acc?.id }
    }
    case 'folder': {
      const f = folders.find((x) => x.id === mailbox.folderId)
      const a = accounts.find((x) => x.id === f?.account_id)
      const accTitle = a?.label?.trim() || a?.email || t('Folder')
      return {
        title: accTitle,
        subtitle: f ? f.name : undefined,
        accountId: a?.id,
      }
    }
    case 'pinned': return { title: t('Pinned'), accountId: acc?.id }
    case 'snoozed': return { title: t('Snoozed'), accountId: acc?.id }
    case 'setaside': return { title: t('Set Aside'), accountId: acc?.id }
    case 'reminders': return { title: t('Reminders'), accountId: acc?.id }
    case 'newsenders': return { title: t('New senders'), accountId: acc?.id }
    case 'blocked': return { title: t('Blocked senders'), accountId: acc?.id }
    case 'scheduled': return { title: t('Scheduled to send'), accountId: acc?.id }
    case 'local-drafts': return { title: t('Drafts'), accountId: acc?.id }
    case 'search': return { title: mailbox.query, subtitle: t('Search'), accountId: acc?.id }
    case 'smartfolder': return { title: smartFolders.find((s) => s.id === mailbox.id)?.name || t('Smart folder'), accountId: acc?.id }
  }
}

type DragAction = 'archive' | 'read' | 'unread' | 'trash'
type DragSweep = { action: DragAction; startIndex: number; currentIndex: number }

const ThreadRow = memo(function ThreadRow({
  t: th, rowIndex, selected, checked, nested, compact, dragTone, isDragging, onOpen, onCheck, onMenu, onStartDrag, onDragEnter,
}: {
  t: ThreadSummary; rowIndex: number; selected: boolean; checked: boolean; nested?: boolean; compact: boolean
  dragTone: DragAction | null; isDragging: boolean
  onOpen: (t: ThreadSummary, e: React.MouseEvent) => void; onCheck: (t: ThreadSummary, e: React.MouseEvent) => void; onMenu: (t: ThreadSummary, e: React.MouseEvent) => void
  onStartDrag: (action: DragAction, rowIndex: number, e: React.PointerEvent) => void
  onDragEnter: (rowIndex: number) => void
}) {
  const { settings } = useStore()
  const showLogo = settings?.loadSenderLogos !== false
  const names = th.participants.length > 1 && th.message_count > 1
    ? th.participants.slice(-3).map((p) => (p.name === 'Ja' || p.name === t('Me') ? t('Me') : displayName(p).split(' ')[0].replace(/,+$/, ''))).join(', ')
    : displayName(th.from)
  const readAction: DragAction = th.unread ? 'read' : 'unread'
  const stripBtn = compact ? 'h-[17px] w-[17px]' : 'h-[19px] w-[19px]'
  const [htmlDragging, setHtmlDragging] = useState(false)
  const rowBg = dragTone === 'trash'
    ? 'bg-danger/15'
    : dragTone === 'archive'
      ? 'bg-success/15'
      : dragTone === 'read' || dragTone === 'unread'
        ? 'bg-accent-soft'
        : selected
          ? 'bg-accent-soft'
          : checked
            ? 'bg-accent-soft/60'
            : 'hover:bg-hover'
  return (
    <div
      draggable={!isDragging}
      onDragStart={(e) => {
        if (isDragging) {
          e.preventDefault()
          return
        }
        const st = useStore.getState()
        const ids = checked && st.checked.length > 0 ? st.checked : [th.thread_id]
        e.dataTransfer.effectAllowed = 'move'
        e.dataTransfer.setData('application/x-kito-threads', JSON.stringify({ ids }))
        e.dataTransfer.setData('text/plain', th.subject || '')
        setHtmlDragging(true)

        // Compact floating drag pill offset away from the cursor tip so sidebar folders stay unobstructed
        const label =
          ids.length > 1
            ? tp(ids.length, '{n} conversation', '{n} conversations')
            : (th.subject || th.from.name || th.from.email || t('(no subject)')).slice(0, 32)
        const pill = document.createElement('div')
        pill.textContent = label
        pill.style.cssText = [
          'position:fixed',
          'top:-9999px',
          'left:-9999px',
          'display:inline-flex',
          'align-items:center',
          'gap:6px',
          'max-width:220px',
          'padding:5px 11px',
          'border-radius:9999px',
          'background:var(--accent)',
          'color:var(--accent-fg)',
          'font-size:12px',
          'font-weight:600',
          'white-space:nowrap',
          'overflow:hidden',
          'text-overflow:ellipsis',
          'box-shadow:0 6px 18px rgba(0,0,0,0.22)',
          'pointer-events:none',
        ].join(';')
        document.body.appendChild(pill)
        e.dataTransfer.setDragImage(pill, -12, -10)
        requestAnimationFrame(() => pill.remove())
      }}
      onDragEnd={() => setHtmlDragging(false)}
      onClick={(e) => onOpen(th, e)}
      onContextMenu={(e) => onMenu(th, e)}
      onPointerEnter={() => isDragging && onDragEnter(rowIndex)}
      className={cx(
        'group relative flex cursor-default gap-2.5 pl-1.5 pr-4 transition-colors',
        compact ? 'py-2' : 'py-3',
        nested && 'pl-5',
        rowBg,
        htmlDragging && 'opacity-45',
      )}
    >
      <div className="relative flex w-5 shrink-0 items-center justify-center">
        {th.unread && (
          <span
            className={cx(
              'pointer-events-none h-2 w-2 rounded-full bg-accent transition-opacity',
              dragTone ? 'opacity-0' : 'group-hover:opacity-0',
            )}
          />
        )}
        <div
          className={cx(
            'absolute inset-0 flex flex-col items-center justify-center transition-opacity',
            compact ? 'gap-0' : 'gap-0.5',
            dragTone ? 'opacity-100 pointer-events-auto' : isDragging ? 'opacity-0 pointer-events-none' : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto',
          )}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            title={t('Done (E)')}
            onPointerDown={(e) => onStartDrag('archive', rowIndex, e)}
            className={cx(
              'flex items-center justify-center rounded-full transition-colors',
              stripBtn,
              dragTone === 'archive'
                ? 'bg-success text-white'
                : 'text-muted hover:bg-success/15 hover:text-success',
            )}
          >
            <Check size={12} />
          </button>
          <button
            type="button"
            title={th.unread ? t('Mark as read') : t('Mark as unread')}
            onPointerDown={(e) => onStartDrag(readAction, rowIndex, e)}
            className={cx(
              'flex items-center justify-center rounded-full transition-colors',
              stripBtn,
              dragTone === 'read' || dragTone === 'unread'
                ? 'bg-accent text-accent-fg'
                : 'text-muted hover:bg-accent-soft hover:text-accent',
            )}
          >
            <Circle size={10} className={th.unread ? 'fill-current' : ''} />
          </button>
          <button
            type="button"
            title={t('Move to Trash (#)')}
            onPointerDown={(e) => onStartDrag('trash', rowIndex, e)}
            className={cx(
              'flex items-center justify-center rounded-full transition-colors',
              stripBtn,
              dragTone === 'trash'
                ? 'bg-danger text-white'
                : 'text-muted hover:bg-danger/15 hover:text-danger',
            )}
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
      <div
        className={cx('relative mt-0.5 shrink-0 self-start', compact ? 'h-[30px] w-[30px]' : 'h-[36px] w-[36px]')}
      >
        {checked ? (
          <div
            onClick={(e) => (e.stopPropagation(), onCheck(th, e))}
            className="flex h-full w-full cursor-pointer items-center justify-center rounded-full bg-accent text-accent-fg"
          >
            <Check size={compact ? 14 : 16} />
          </div>
        ) : (
          <Avatar addr={th.from} size={compact ? 30 : 36} ringColor={th.account_color || 'var(--accent)'} showLogo={showLogo} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className={cx('truncate text-[13.5px]', th.unread ? 'font-semibold text-fg' : 'font-medium text-fg/85')}>{names}</span>
          {th.has_draft && <span className="text-[11.5px] font-medium text-danger">{t('Draft')}</span>}
          <span className="flex-1" />
          {th.pinned && <Pin size={12.5} className="fill-current text-pin" />}
          {th.muted && <BellOff size={12.5} className="text-faint" />}
          <span className={cx('shrink-0 text-[12px] tabular-nums', th.unread ? 'font-medium text-accent' : 'text-muted')}>{listDate(th.last_date)}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className={cx('min-w-0 flex-1 truncate text-[13px]', th.unread ? 'font-medium text-fg' : 'text-fg/80')}>{th.subject}</span>
          {th.note && <StickyNote size={12.5} className="shrink-0 text-warning" />}
          {th.has_attachments && <Paperclip size={13} className="shrink-0 text-muted" />}
          {th.message_count > 1 && (
            <span className="shrink-0 rounded bg-surface-2 px-1.5 py-[1px] text-[11px] font-medium tabular-nums text-muted">
              {th.message_count}
            </span>
          )}
        </div>
        {!compact && <div className="mt-0.5 line-clamp-1 text-[12.5px] text-muted">{th.snippet || ' '}</div>}
        {(th.snoozed_until || th.reminder_at || th.is_new_sender || th.labels.length > 0 || th.resurfaced_at) && (
          <div className="mt-1 flex flex-wrap gap-1">
            {th.snoozed_until && <Chip icon={<Clock size={11} />}>{new Date(th.snoozed_until).getFullYear() > 9000 ? t('someday') : listDate(th.snoozed_until)}</Chip>}
            {th.reminder_at && <Chip icon={<AlarmClock size={11} />}>{listDate(th.reminder_at)}</Chip>}
            {th.resurfaced_at && !th.snoozed_until && <Chip icon={<AlarmClock size={11} />} tone="accent">{t('back')}</Chip>}
            {th.is_new_sender && <Chip icon={<ShieldCheck size={11} />} tone="warn">{t('new sender')}</Chip>}
            {th.labels.slice(0, 3).map((l) => <Chip key={l}>{l}</Chip>)}
          </div>
        )}
      </div>
    </div>
  )
})

function Chip({ children, icon, tone }: { children: React.ReactNode; icon?: React.ReactNode; tone?: 'warn' | 'accent' }) {
  return (
    <span className={cx(
      'inline-flex items-center gap-1 rounded-md px-1.5 py-[1px] text-[11px]',
      tone === 'warn' ? 'bg-warning/15 text-warning' : tone === 'accent' ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted border border-line',
    )}>
      {icon}
      {children}
    </span>
  )
}

function GroupRow({ category, threads, expanded, onToggle }: { category: Category; threads: ThreadSummary[]; expanded: boolean; onToggle: () => void }) {
  const { act } = useStore()
  const meta = CAT_META[category]
  const unread = threads.filter((t) => t.unread).length
  const senders = [...new Set(threads.map((t) => displayName(t.from)))].slice(0, 4).join(', ')
  return (
    <div onClick={onToggle} className="group flex cursor-default items-center gap-3 border-b border-line/60 px-3.5 py-2.5 hover:bg-hover">
      <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full text-white" style={{ background: meta.color }}>{meta.icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className={cx('text-[13.5px]', unread ? 'font-semibold' : '')}>{meta.label}</span>
          <span className="rounded-full bg-surface-2 px-1.5 text-[11.5px] text-muted">{threads.length}</span>
          {unread > 0 && <span className="text-[11.5px] font-medium text-accent">{tp(unread, '{n} new', '{n} new')}</span>}
          <span className="flex-1" />
          {expanded ? <ChevronDown size={15} className="text-muted" /> : <ChevronRight size={15} className="text-muted" />}
        </div>
        <div className="truncate text-[12.5px] text-muted">{senders}</div>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation()
          void act('archive', threads.map((t) => t.thread_id))
        }}
        className="hidden h-7 items-center gap-1 rounded-lg border border-line bg-surface px-2 text-[12px] hover:bg-hover group-hover:flex"
        title={t('Mark all as done')}
      >
        <Check size={13} /> {t('Done ({n})', { n: threads.length })}
      </button>
    </div>
  )
}

export default function ThreadList() {
  const s = useStore()
  const { threads, loading, hasMore, selected, checked, mailbox, settings, counts, loadMore, select, toggleCheck, act, clearChecks, refreshList } = s
  const header = useMailboxHeader()
  const parentRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState<Set<Category>>(new Set())
  const [menu, setMenu] = useState<{ x: number; y: number; t: ThreadSummary } | null>(null)
  const [drag, setDrag] = useState<DragSweep | null>(null)
  const [filterOpen, setFilterOpen] = useState(false)
  const [quickFilter, setQuickFilter] = useState<'unread' | 'attachments' | 'pinned' | 'notes' | null>(null)
  const dragRef = useRef<DragSweep | null>(null)
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const rowsRef = useRef<Row[]>([])
  const smart = mailbox.kind === 'smart' && settings?.smartInbox !== false && !quickFilter
  const groupCats = useMemo(() => {
    const g = new Set<Category>()
    if (smart && settings?.groupNotifications !== false) g.add('notification')
    if (smart && settings?.groupNewsletters !== false) g.add('newsletter')
    return g
  }, [smart, settings])
  const visibleThreads = useMemo(() => {
    if (!quickFilter) {
      return threads
    }
    return threads.filter((th) => {
      if (quickFilter === 'unread') {
        return th.unread
      }
      if (quickFilter === 'attachments') {
        return th.has_attachments
      }
      if (quickFilter === 'pinned') {
        return th.pinned
      }
      return Boolean(th.note)
    })
  }, [threads, quickFilter])
  const rows = useMemo(
    () => buildRows(visibleThreads, smart, groupCats, expanded, smart && settings?.gatekeeper === 'on' ? counts?.newsenders || 0 : 0),
    [visibleThreads, smart, groupCats, expanded, settings?.gatekeeper, counts?.newsenders],
  )
  rowsRef.current = rows
  const compact = settings?.density === 'compact'
  const virt = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (i) => (rows[i].kind === 'header' ? 34 : rows[i].kind === 'banner' ? 52 : compact ? 58 : 82),
    overscan: 12,
    getItemKey: (i) => rows[i].key,
  })

  useEffect(() => {
    const items = virt.getVirtualItems()
    const last = items[items.length - 1]
    if (last && last.index >= rows.length - 8 && !loading && rows.length > 0) void loadMore()
  }, [virt.getVirtualItems(), rows.length, loading, hasMore])

  // keep the selected row visible when navigating with the keyboard
  useEffect(() => {
    if (!selected) return
    const idx = rows.findIndex((r) => r.kind === 'thread' && r.t.thread_id === selected)
    if (idx >= 0) virt.scrollToIndex(idx, { align: 'auto' })
  }, [selected])

  // drag-to-apply quick actions across multiple rows (with edge auto-scroll)
  useEffect(() => {
    if (!drag) return
    let raf = 0
    const updateFromPoint = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-index]')
      if (!el) return
      const idx = Number(el.dataset.index)
      if (!Number.isNaN(idx) && dragRef.current && dragRef.current.currentIndex !== idx) {
        const next = { ...dragRef.current, currentIndex: idx }
        dragRef.current = next
        setDrag(next)
      }
    }
    const tick = () => {
      const container = parentRef.current
      if (container && dragRef.current) {
        const rect = container.getBoundingClientRect()
        const { x, y } = pointerPosRef.current
        const edge = 48
        let delta = 0
        if (y < rect.top + edge) delta = -Math.ceil(((rect.top + edge - y) / edge) * 14)
        else if (y > rect.bottom - edge) delta = Math.ceil(((y - (rect.bottom - edge)) / edge) * 14)
        if (delta !== 0) {
          container.scrollTop += delta
          updateFromPoint(x, Math.max(rect.top + 4, Math.min(rect.bottom - 4, y)))
        }
      }
      raf = requestAnimationFrame(tick)
    }
    const onMove = (e: PointerEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY }
      updateFromPoint(e.clientX, e.clientY)
    }
    const finish = (commit: boolean) => {
      const cur = dragRef.current
      dragRef.current = null
      setDrag(null)
      if (!commit || !cur) return
      const lo = Math.min(cur.startIndex, cur.currentIndex)
      const hi = Math.max(cur.startIndex, cur.currentIndex)
      const ids: number[] = []
      for (let i = lo; i <= hi; i++) {
        const r = rowsRef.current[i]
        if (r?.kind === 'thread') ids.push(r.t.thread_id)
      }
      if (ids.length) void act(cur.action, ids)
    }
    const onUp = () => finish(true)
    const onCancel = () => finish(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish(false)
    }
    raf = requestAnimationFrame(tick)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('blur', onCancel)
    window.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('blur', onCancel)
      window.removeEventListener('keydown', onKey)
    }
  }, [!!drag, act])

  const startDrag = (action: DragAction, rowIndex: number, e: React.PointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    pointerPosRef.current = { x: e.clientX, y: e.clientY }
    const next: DragSweep = { action, startIndex: rowIndex, currentIndex: rowIndex }
    dragRef.current = next
    setDrag(next)
  }

  const updateDragIndex = (rowIndex: number) => {
    if (!dragRef.current || dragRef.current.currentIndex === rowIndex) return
    const next = { ...dragRef.current, currentIndex: rowIndex }
    dragRef.current = next
    setDrag(next)
  }

  const dragRange = drag ? { lo: Math.min(drag.startIndex, drag.currentIndex), hi: Math.max(drag.startIndex, drag.currentIndex) } : null
  const dragCount = dragRange
    ? rows.slice(dragRange.lo, dragRange.hi + 1).filter((r) => r.kind === 'thread').length
    : 0

  const selectedFolder = mailbox.kind === 'folder' ? s.folders.find((f) => f.id === mailbox.folderId) : null
  if (mailbox.kind === 'scheduled' || mailbox.kind === 'local-drafts') {
    return <DraftList kind={mailbox.kind} />
  }
  if (selectedFolder?.role === 'drafts') {
    return <DraftList kind="local-drafts" accountId={selectedFolder.account_id} folderId={selectedFolder.id} />
  }

  const open = (t: ThreadSummary, e: React.MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) toggleCheck(t.thread_id, e.shiftKey)
    else {
      clearChecks()
      select(t.thread_id)
    }
  }

  const menuItems = (th: ThreadSummary): MenuItem[] => {
    const ids = checked.includes(th.thread_id) ? checked : [th.thread_id]
    const emails = [th.from.email]
    return [
      { label: t('Done'), icon: <Check size={14} />, hint: 'E', onClick: () => void act('archive', ids) },
      { label: th.unread ? t('Mark as read') : t('Mark as unread'), icon: th.unread ? <MailOpen size={14} /> : <Mail size={14} />, hint: 'U', onClick: () => void act(th.unread ? 'read' : 'unread', ids) },
      { label: th.pinned ? t('Unpin') : t('Pin'), icon: <Pin size={14} />, hint: 'S', onClick: () => void act(th.pinned ? 'unpin' : 'pin', ids) },
      { label: t('Snooze…'), icon: <Clock size={14} />, hint: 'H', onClick: () => useStore.setState({ snoozeFor: ids, pickerMode: 'snooze' }) },
      {
        label: t('Create task or ticket…'),
        icon: <CheckSquare size={14} />,
        hint: 'T',
        onClick: () =>
          useStore.setState({
            taskFor: {
              threadId: th.thread_id,
              subject: th.subject || '',
              from: th.from.name ? `${th.from.name} <${th.from.email}>` : th.from.email,
              snippet: th.snippet || '',
            },
          }),
      },
      { label: th.set_aside ? t('Back to Inbox') : t('Set aside'), icon: <Coffee size={14} />, onClick: () => void act(th.set_aside ? 'unaside' : 'aside', ids) },
      { label: th.priority ? t('Remove priority') : t('Mark as priority'), icon: <Star size={14} />, onClick: () => void act(th.priority ? 'unpriority' : 'priority', ids) },
      { label: th.muted ? t('Unmute conversation') : t('Mute conversation'), icon: <BellOff size={14} />, hint: 'M', onClick: () => void act(th.muted ? 'unmute' : 'mute', ids) },
      { label: t('Move to folder…'), icon: <FolderInput size={14} />, hint: 'V', onClick: () => useStore.setState({ moveFor: ids }) },
      { label: t('Move to Inbox'), icon: <Inbox size={14} />, onClick: () => void act('moveToInbox', ids) },
      { separator: true, label: '' },
      { label: t('Sender → People'), icon: <Users size={14} />, onClick: () => void s.categorize(emails, 'people') },
      { label: t('Sender → Notifications'), icon: <Bell size={14} />, onClick: () => void s.categorize(emails, 'notification') },
      { label: t('Sender → Newsletters'), icon: <Newspaper size={14} />, onClick: () => void s.categorize(emails, 'newsletter') },
      { label: t('Priority sender'), icon: <Flag size={14} />, onClick: () => void s.senders('vip', emails) },
      { label: t('Accept sender'), icon: <ShieldCheck size={14} />, onClick: () => void s.senders('accept', emails) },
      { label: t('Block {email}', { email: th.from.email }), icon: <ShieldX size={14} />, danger: true, onClick: () => void s.senders('block', emails) },
      { separator: true, label: '' },
      { label: t('Unsubscribe from list'), icon: <X size={14} />, onClick: () => void act('unsubscribe', ids) },
      { label: t('Spam'), icon: <TriangleAlert size={14} />, onClick: () => void act('spam', ids) },
      { label: t('Move to Trash'), icon: <Trash2 size={14} />, hint: '#', danger: true, onClick: () => void act('trash', ids) },
      ...(mailbox.kind === 'unified' && (mailbox.role === 'trash' || mailbox.role === 'junk')
        ? [{ label: t('Delete forever'), icon: <Trash2 size={14} />, danger: true, onClick: () => void act('deleteForever', ids) }]
        : []),
    ]
  }

  const showSearch = s.searchOpen || mailbox.kind === 'search'

  return (
    <section className="flex h-full w-[400px] shrink-0 flex-col border-r border-line bg-surface max-md:w-full max-md:shrink max-md:border-r-0">
      <div className="titlebar-drag flex h-14 shrink-0 items-center gap-1.5 px-4 max-md:px-2">
        <DrawerButton />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold leading-tight text-fg">{header.title}</div>
          {header.subtitle && <div className="truncate text-[12px] leading-tight text-muted">{header.subtitle}</div>}
        </div>
        {loading ? (
          <Spinner className="mx-1.5 text-muted" />
        ) : (
          <IconButton title={t('Refresh')} onClick={() => void refreshList(true)}><RefreshCw size={15} /></IconButton>
        )}
        <IconButton
          title={t('Filter messages')}
          active={filterOpen || !!quickFilter}
          onClick={() => {
            if (filterOpen && quickFilter) {
              setQuickFilter(null)
              setFilterOpen(false)
            } else {
              setFilterOpen(!filterOpen)
            }
          }}
        >
          <SlidersHorizontal size={15} />
        </IconButton>
        <IconButton
          title={t('Search')}
          active={showSearch}
          onClick={() => {
            if (showSearch) {
              s.setSearchOpen(false)
              if (mailbox.kind === 'search') s.setMailbox({ kind: 'smart' })
            } else {
              s.setSearchOpen(true)
              requestAnimationFrame(() => document.getElementById('octo-search')?.focus())
            }
          }}
        >
          <Search size={16} />
        </IconButton>
        <IconButton title={t('New message')} onClick={() => s.compose({ mode: 'new', accountId: header.accountId })}>
          <PenLine size={16} />
        </IconButton>
      </div>
      {showSearch && (
        <div className="px-3 pb-2.5">
          <SearchBar autoFocus onClose={() => s.setSearchOpen(false)} />
        </div>
      )}
      {(filterOpen || quickFilter) && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line/70 px-3 pb-2.5">
          {([
            ['unread', t('Unread')],
            ['attachments', t('Attachments')],
            ['pinned', t('Pinned')],
            ['notes', t('Notes')],
          ] as const).map(([key, label]) => {
            const active = quickFilter === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setQuickFilter(active ? null : key)}
                className={cx(
                  'rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition-colors',
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface-2 text-muted hover:text-fg',
                )}
              >
                {label}
              </button>
            )
          })}
          {quickFilter && (
            <button
              type="button"
              onClick={() => setQuickFilter(null)}
              className="ml-auto text-[11.5px] text-muted hover:text-fg"
            >
              {t('Clear')}
            </button>
          )}
        </div>
      )}
      {checked.length > 0 && (
        <div className="flex items-center gap-1 border-b border-line bg-accent-soft px-2 py-1.5">
          <span className="px-1.5 text-[12.5px] font-medium text-accent">{t('Selected: {n}', { n: checked.length })}</span>
          <span className="flex-1" />
          <IconButton title={t('Done')} onClick={() => void act('archive')}><Check size={15} /></IconButton>
          <IconButton title={t('Mark read')} onClick={() => void act('read')}><MailOpen size={15} /></IconButton>
          <IconButton title={t('Pin')} onClick={() => void act('pin')}><Pin size={15} /></IconButton>
          <IconButton title={t('Snooze')} onClick={() => useStore.setState({ snoozeFor: checked, pickerMode: 'snooze' })}><Clock size={15} /></IconButton>
          <IconButton title={t('Move')} onClick={() => useStore.setState({ moveFor: checked })}><FolderInput size={15} /></IconButton>
          <IconButton danger title={t('Move to Trash')} onClick={() => void act('trash')}><Trash2 size={15} /></IconButton>
          <IconButton title={t('Clear selection')} onClick={clearChecks}><X size={15} /></IconButton>
        </div>
      )}
      <div ref={parentRef} className={cx('relative min-h-0 flex-1 overflow-y-auto', drag && 'select-none')}>
        {!loading && rows.length === 0 ? (
          <Empty icon={mailbox.kind === 'smart' ? <InboxZero /> : <NoResults />} title={mailbox.kind === 'smart' ? t('All done!') : mailbox.kind === 'search' ? t('Nothing found') : t('Nothing here')} hint={mailbox.kind === 'smart' ? t('Nothing left to deal with in your inbox.') : mailbox.kind === 'search' ? t('Try other words or operators, e.g. from:, newer_than:30d, in:anywhere.') : undefined} />
        ) : (
          <div style={{ height: virt.getTotalSize(), position: 'relative' }}>
            {virt.getVirtualItems().map((vi) => {
              const r = rows[vi.index]
              const inDrag = drag && dragRange && vi.index >= dragRange.lo && vi.index <= dragRange.hi
              return (
                <div key={vi.key} data-index={vi.index} ref={virt.measureElement} style={{ position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${vi.start}px)` }}>
                  {r.kind === 'header' && (
                    <div className="flex h-[34px] items-end bg-surface px-4 pb-1.5 text-[12.5px] font-medium text-muted">
                      {r.label}
                      {r.count ? <span className="ml-1.5 text-[11.5px] font-normal text-faint">{r.count}</span> : null}
                    </div>
                  )}
                  {r.kind === 'banner' && (
                    <button onClick={() => s.setMailbox({ kind: 'newsenders' })} className="flex w-full items-center gap-3 border-b border-line bg-warning/10 px-4 py-3 text-left hover:bg-warning/15">
                      <ShieldCheck size={18} className="text-warning" />
                      <span className="flex-1 text-[13px]"><b>{r.count}</b> {tp(r.count, 'new sender is waiting for your decision', 'new senders are waiting for your decision')}</span>
                      <ChevronRight size={15} className="text-muted" />
                    </button>
                  )}
                  {r.kind === 'group' && (
                    <GroupRow
                      category={r.category}
                      threads={r.threads}
                      expanded={expanded.has(r.category)}
                      onToggle={() => {
                        const n = new Set(expanded)
                        if (n.has(r.category)) n.delete(r.category)
                        else n.add(r.category)
                        setExpanded(n)
                      }}
                    />
                  )}
                  {r.kind === 'thread' && (
                    <ThreadRow
                      t={r.t}
                      rowIndex={vi.index}
                      nested={r.nested}
                      compact={compact}
                      selected={selected === r.t.thread_id}
                      checked={checked.includes(r.t.thread_id)}
                      dragTone={inDrag ? drag.action : null}
                      isDragging={!!drag}
                      onOpen={open}
                      onCheck={(t, e) => toggleCheck(t.thread_id, e.shiftKey)}
                      onMenu={(t, e) => {
                        e.preventDefault()
                        setMenu({ x: e.clientX, y: e.clientY, t })
                      }}
                      onStartDrag={startDrag}
                      onDragEnter={updateDragIndex}
                    />
                  )}
                </div>
              )
            })}
          </div>
        )}
        {loading && rows.length === 0 && (
          <div className="flex justify-center p-8 text-muted"><Spinner /></div>
        )}
      </div>
      {drag && dragCount > 1 && (
        <div
          className={cx(
            'pointer-events-none flex items-center justify-center gap-2 border-t px-3 py-1.5 text-[12.5px] font-medium',
            drag.action === 'trash'
              ? 'border-danger/30 bg-danger/15 text-danger'
              : drag.action === 'archive'
                ? 'border-success/30 bg-success/15 text-success'
                : 'border-accent/30 bg-accent-soft text-accent',
          )}
        >
          {drag.action === 'trash' ? <Trash2 size={14} /> : drag.action === 'archive' ? <Check size={14} /> : <Circle size={12} className={drag.action === 'unread' ? 'fill-current' : ''} />}
          <span>
            {drag.action === 'trash' ? t('Move to Trash') : drag.action === 'archive' ? t('Done') : drag.action === 'read' ? t('Mark as read') : t('Mark as unread')} ({dragCount})
          </span>
        </div>
      )}
      <Menu items={menu ? menuItems(menu.t) : []} anchor={menu ? { x: menu.x, y: menu.y } : null} onClose={() => setMenu(null)} />
    </section>
  )
}
