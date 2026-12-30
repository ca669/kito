import {
  AlarmClock, Archive, Ban, Bell, CalendarDays, CheckSquare, ChevronDown, ChevronRight, Clock, Contact, FileEdit, Folder as FolderIcon,
  Inbox, MailCheck, Newspaper, Pin, Plus, RefreshCw, Search, Send, Settings, ShieldQuestion, Sparkles, Trash2, TriangleAlert, Users, Coffee,
} from 'lucide-react'
import { type ReactNode, useMemo, useRef, useState } from 'react'
import type { Account, Folder, MailboxRef } from '../../../shared/types'
import logo from '../assets/logo.svg'
import { api } from '../lib/api'
import { useStore } from '../lib/store'
import { askText, cx, IconButton, Menu, type MenuItem, Spinner } from './ui'
import { dateLocale, t } from '../../../shared/i18n'

function sameRef(a: MailboxRef, b: MailboxRef): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

const KITO_DRAG_MIME = 'application/x-kito-threads'

function readDraggedThreadIds(e: React.DragEvent): number[] | null {
  try {
    const raw = e.dataTransfer.getData(KITO_DRAG_MIME)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as { ids?: unknown }
    if (!Array.isArray(parsed.ids)) {
      return null
    }
    const ids = parsed.ids.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
    return ids.length > 0 ? ids : null
  } catch {
    return null
  }
}

function hasDraggedThreads(e: React.DragEvent): boolean {
  return Array.from(e.dataTransfer.types || []).includes(KITO_DRAG_MIME)
}

function Item({
  icon, label, count, refTo, accountFilter = null, onClick, active, dim, color, onContext, compact, onDropThreads,
}: {
  icon: ReactNode; label: string; count?: number; refTo?: MailboxRef; accountFilter?: number | null; onClick?: () => void
  active?: boolean; dim?: boolean; color?: string; onContext?: (e: React.MouseEvent) => void; compact?: boolean
  onDropThreads?: (ids: number[]) => void
}) {
  const { mailbox, accountFilter: af, view, setMailbox } = useStore()
  const [dragOver, setDragOver] = useState(false)
  const isActive = active ?? (view === 'mail' && !!refTo && sameRef(mailbox, refTo) && af === accountFilter)

  const handleDrop = (ids: number[]) => {
    if (onDropThreads) {
      onDropThreads(ids)
      return
    }
    if (!refTo) {
      return
    }
    const st = useStore.getState()
    if (refTo.kind === 'folder') {
      void st.move(ids, refTo.folderId)
    } else if (refTo.kind === 'smart') {
      void st.act('moveToInbox', ids)
    } else if (refTo.kind === 'pinned') {
      void st.act('pin', ids)
    } else if (refTo.kind === 'unified') {
      if (refTo.role === 'archive') void st.act('archive', ids)
      else if (refTo.role === 'trash') void st.act('trash', ids)
      else if (refTo.role === 'junk') void st.act('spam', ids)
      else if (refTo.role === 'inbox') void st.act('moveToInbox', ids)
    }
  }

  const canDrop =
    !!onDropThreads ||
    (!!refTo &&
      (refTo.kind === 'folder' ||
        refTo.kind === 'smart' ||
        refTo.kind === 'pinned' ||
        (refTo.kind === 'unified' && ['archive', 'trash', 'junk', 'inbox'].includes(refTo.role))))

  return (
    <button
      onClick={() => (onClick ? onClick() : refTo && setMailbox(refTo, accountFilter))}
      onContextMenu={onContext}
      onDragOver={(e) => {
        if (!canDrop || !hasDraggedThreads(e)) {
          return
        }
        e.preventDefault()
        e.dataTransfer.dropEffect = 'move'
        if (!dragOver) {
          setDragOver(true)
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) {
          return
        }
        if (dragOver) {
          setDragOver(false)
        }
      }}
      onDrop={(e) => {
        if (!canDrop) {
          return
        }
        e.preventDefault()
        setDragOver(false)
        const ids = readDraggedThreadIds(e)
        if (ids) {
          handleDrop(ids)
        }
      }}
      className={cx(
        'group flex w-full items-center gap-2.5 rounded-lg px-2.5 text-left transition-colors',
        compact ? 'h-7 text-[13px]' : 'h-8 text-[13.5px]',
        dragOver
          ? 'bg-accent font-semibold text-accent-fg shadow-xs ring-2 ring-accent/40'
          : isActive
            ? 'bg-accent-soft font-medium text-accent'
            : 'text-fg hover:bg-hover',
        dim && !isActive && !dragOver && 'text-muted',
      )}
    >
      <span className={cx('flex w-4 justify-center', dragOver ? 'text-accent-fg' : !isActive && 'text-muted')} style={color && !isActive && !dragOver ? { color } : undefined}>
        {icon}
      </span>
      <span className="flex-1 truncate">{label}</span>
      {!!count && <span className={cx('text-[11.5px] tabular-nums', dragOver ? 'text-accent-fg/90' : isActive ? 'text-accent' : 'text-muted')}>{count > 999 ? '999+' : count}</span>}
    </button>
  )
}

function readOpenState(storageKey: string | undefined, fallback: boolean): boolean {
  if (!storageKey) return fallback
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved === '0') return false
    if (saved === '1') return true
  } catch {
    /* ignore */
  }
  return fallback
}

function writeOpenState(storageKey: string | undefined, open: boolean): void {
  if (!storageKey) return
  try {
    localStorage.setItem(storageKey, open ? '1' : '0')
  } catch {
    /* ignore */
  }
}

function Section({ title, children, defaultOpen = true, right, storageKey, first }: { title: string; children: ReactNode; defaultOpen?: boolean; right?: ReactNode; storageKey?: string; first?: boolean }) {
  const [open, setOpen] = useState(() => readOpenState(storageKey, defaultOpen))
  const toggle = () => {
    const next = !open
    setOpen(next)
    writeOpenState(storageKey, next)
  }
  return (
    <div className={first ? 'mt-1' : 'mt-3.5'}>
      <div className="group flex items-center px-2 pb-1">
        <button onClick={toggle} className="flex flex-1 items-center gap-1 text-[12px] font-medium text-muted hover:text-fg">
          {open ? <ChevronDown size={12} className="text-faint" /> : <ChevronRight size={12} className="text-faint" />}
          <span>{title}</span>
        </button>
        {right}
      </div>
      {open && children}
    </div>
  )
}

const ROLE_ICON: Record<string, ReactNode> = {
  inbox: <Inbox size={14} />, sent: <Send size={14} />, drafts: <FileEdit size={14} />, archive: <Archive size={14} />,
  all: <Archive size={14} />, trash: <Trash2 size={14} />, junk: <TriangleAlert size={14} />, blocked: <Ban size={14} />,
  flagged: <Pin size={14} />, important: <Bell size={14} />,
}
const ROLE_LABEL: Record<string, string> = {
  inbox: t('Inbox'), sent: t('Sent'), drafts: t('Drafts'), archive: t('Archive'), all: t('All mail'), trash: t('Trash'),
  junk: t('Spam'), blocked: t('Blocked'), flagged: t('Flagged'), important: t('Important'),
}
const PRIMARY_ROLES = new Set(['inbox', 'flagged', 'drafts', 'sent', 'archive'])

function AccountFolders({ folders }: { folders: Folder[] }) {
  const { counts, mailbox, view, toast } = useStore()
  const [menu, setMenu] = useState<{ x: number; y: number; folder: Folder } | null>(null)
  const [showMore, setShowMore] = useState(false)
  const sorted = useMemo(() => {
    const roleOrder = ['inbox', 'flagged', 'drafts', 'sent', 'archive', 'all', 'junk', 'blocked', 'trash']
    const sys = folders.filter((f) => f.role && f.role !== 'important').sort((a, b) => roleOrder.indexOf(a.role!) - roleOrder.indexOf(b.role!))
    const primary = sys.filter((f) => PRIMARY_ROLES.has(f.role!))
    const secondary = sys.filter((f) => !PRIMARY_ROLES.has(f.role!))
    const user = folders.filter((f) => !f.role && f.path !== '[Gmail]').sort((a, b) => a.path.localeCompare(b.path, dateLocale()))
    return { primary, secondary, user }
  }, [folders])
  const depth = (f: Folder) => (f.delimiter ? f.path.split(f.delimiter).length - 1 : 0)
  const moreFolders = [...sorted.secondary, ...sorted.user]
  const moreHasActive = view === 'mail' && mailbox.kind === 'folder' && moreFolders.some((f) => f.id === mailbox.folderId)
  const moreOpen = showMore || moreHasActive

  const items: MenuItem[] = menu
    ? [
        { label: t('Sync now'), icon: <RefreshCw size={14} />, onClick: () => void api.syncFolder(menu.folder.id) },
        { label: t('Always sync in the background'), onClick: () => void api.setFolderSync(menu.folder.id, 'always') },
        { label: t('Don’t sync'), onClick: () => void api.setFolderSync(menu.folder.id, 'never') },
        { separator: true, label: '' },
        {
          label: t('Rename…'), disabled: !!menu.folder.role,
          onClick: async () => {
            const name = await askText(t('New folder name'), menu.folder.name)
            if (name) void api.renameFolder(menu.folder.id, name).catch((e) => toast({ level: 'error', message: String(e) }))
          },
        },
        {
          label: t('Delete folder'), danger: true, disabled: !!menu.folder.role,
          onClick: () => {
            if (window.confirm(t('Delete the folder “{name}” and everything in it on the server?', { name: menu.folder.name }))) void api.deleteFolder(menu.folder.id).catch((e) => toast({ level: 'error', message: String(e) }))
          },
        },
      ]
    : []

  return (
    <div className="ml-3.5 mt-0.5 border-l border-line/70 pl-1.5">
      {sorted.primary.map((f) => (
        <Item
          key={f.id}
          compact
          icon={ROLE_ICON[f.role!] || <FolderIcon size={14} />}
          label={ROLE_LABEL[f.role!] || f.name}
          count={f.role === 'inbox' ? counts?.folders[f.id] : undefined}
          refTo={{ kind: 'folder', folderId: f.id }}
          onContext={(e) => (e.preventDefault(), setMenu({ x: e.clientX, y: e.clientY, folder: f }))}
        />
      ))}
      {moreFolders.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            onDragOver={(e) => {
              if (hasDraggedThreads(e)) {
                e.preventDefault()
                if (!moreOpen) {
                  setShowMore(true)
                }
              }
            }}
            className="flex h-7 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[12px] text-faint transition-colors hover:bg-hover hover:text-muted"
          >
            {moreOpen ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            <span>{moreOpen ? t('Less') : t('More')}</span>
          </button>
          {moreOpen && (
            <>
              {sorted.secondary.map((f) => (
                <Item
                  key={f.id}
                  compact
                  dim
                  icon={ROLE_ICON[f.role!] || <FolderIcon size={14} />}
                  label={ROLE_LABEL[f.role!] || f.name}
                  count={f.role === 'junk' ? counts?.folders[f.id] : undefined}
                  refTo={{ kind: 'folder', folderId: f.id }}
                  onContext={(e) => (e.preventDefault(), setMenu({ x: e.clientX, y: e.clientY, folder: f }))}
                />
              ))}
              {sorted.user.map((f) => (
                <div key={f.id} style={{ paddingLeft: Math.min(depth(f), 4) * 10 }}>
                  <Item
                    compact
                    dim
                    icon={<FolderIcon size={14} />}
                    label={f.name}
                    count={counts?.folders[f.id]}
                    refTo={{ kind: 'folder', folderId: f.id }}
                    onContext={(e) => (e.preventDefault(), setMenu({ x: e.clientX, y: e.clientY, folder: f }))}
                  />
                </div>
              ))}
            </>
          )}
        </>
      )}
      <Menu items={items} anchor={menu ? { x: menu.x, y: menu.y } : null} onClose={() => setMenu(null)} />
    </div>
  )
}

function AccountBlock({ account, folders, defaultOpen }: { account: Account; folders: Folder[]; defaultOpen: boolean }) {
  const { counts, sync, mailbox, view, setMailbox, toast } = useStore()
  const storageKey = `octo.acc.${account.id}`
  const [open, setOpen] = useState(() => readOpenState(storageKey, defaultOpen))
  const [dragOver, setDragOver] = useState(false)
  const expandTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inbox = useMemo(() => folders.find((f) => f.role === 'inbox'), [folders])
  const unread = inbox ? counts?.folders[inbox.id] : undefined
  const st = sync[account.id]
  const title = account.label?.trim() || (account.name && account.name !== account.email.split('@')[0] ? account.name : account.email)
  const isInboxActive = !open && view === 'mail' && mailbox.kind === 'folder' && !!inbox && mailbox.folderId === inbox.id

  const toggle = () => {
    const next = !open
    setOpen(next)
    writeOpenState(storageKey, next)
  }

  const openInbox = () => {
    if (inbox) {
      setMailbox({ kind: 'folder', folderId: inbox.id }, null)
    } else {
      toggle()
    }
  }

  const createFolder = async (e: React.MouseEvent) => {
    e.stopPropagation()
    const name = await askText(t('New folder in {account}', { account: account.email }), '', t('Folder name'))
    if (name) {
      void api.createFolder(account.id, name).catch((err) => toast({ level: 'error', message: String(err) }))
    }
  }

  return (
    <div className="mt-0.5">
      <div
        onDragOver={(e) => {
          if (!hasDraggedThreads(e)) {
            return
          }
          e.preventDefault()
          e.dataTransfer.dropEffect = 'move'
          if (!dragOver) {
            setDragOver(true)
          }
          if (!open && !expandTimer.current) {
            expandTimer.current = setTimeout(() => {
              expandTimer.current = null
              setOpen(true)
              writeOpenState(storageKey, true)
            }, 450)
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget.contains(e.relatedTarget as Node | null)) {
            return
          }
          setDragOver(false)
          if (expandTimer.current) {
            clearTimeout(expandTimer.current)
            expandTimer.current = null
          }
        }}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          if (expandTimer.current) {
            clearTimeout(expandTimer.current)
            expandTimer.current = null
          }
          const ids = readDraggedThreadIds(e)
          if (ids && inbox) {
            void useStore.getState().move(ids, inbox.id)
          }
        }}
        className={cx(
          'group flex h-8 items-center gap-1 rounded-lg px-1.5 transition-colors',
          dragOver
            ? 'bg-accent font-semibold text-accent-fg shadow-xs ring-2 ring-accent/40'
            : isInboxActive
              ? 'bg-accent-soft text-accent'
              : 'text-fg hover:bg-hover',
        )}
      >
        <button
          type="button"
          onClick={toggle}
          title={open ? t('Collapse') : t('Expand')}
          className="flex h-6 w-5 shrink-0 items-center justify-center rounded text-faint hover:text-fg"
        >
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>
        <button
          type="button"
          onClick={openInbox}
          title={account.email}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ background: account.color || 'var(--accent)' }}
          />
          <span className={cx('truncate text-[13.5px]', isInboxActive || unread ? 'font-medium' : 'font-normal')}>
            {title}
          </span>
        </button>
        {st?.state === 'error' && (
          <span title={st.error || ''} className="shrink-0">
            <TriangleAlert size={12} className="text-danger" />
          </span>
        )}
        <button
          type="button"
          onClick={createFolder}
          title={t('New folder…')}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted opacity-0 transition-opacity hover:bg-surface-2 hover:text-fg group-hover:opacity-100"
        >
          <Plus size={13} />
        </button>
        {!!unread && (
          <span className={cx('shrink-0 pr-1 text-[11.5px] tabular-nums', isInboxActive ? 'font-medium text-accent' : 'text-muted')}>
            {unread > 999 ? '999+' : unread}
          </span>
        )}
      </div>
      {open && <AccountFolders folders={folders} />}
    </div>
  )
}

export default function Sidebar() {
  const { accounts, folders, counts, smartFolders, openTodos, settings, sync, view, setView, server } = useStore()
  const syncing = Object.values(sync).some((s) => s.state === 'syncing' || s.state === 'connecting')
  const errors = Object.values(sync).filter((s) => s.state === 'error')
  const c = counts
  const isMacApp = typeof navigator !== 'undefined' && navigator.userAgent.includes('Electron') && /Mac/i.test(navigator.platform)

  return (
    <aside className="flex h-full w-[248px] shrink-0 flex-col border-r border-line bg-panel">
      {isMacApp && <div className="titlebar-drag h-9 shrink-0" />}
      <div className={cx('titlebar-drag flex items-center gap-2 px-3 pb-2', isMacApp ? 'pt-0.5' : 'pt-3')}>
        <img src={logo} alt="" className="h-7 w-7" draggable={false} />
        <div className="flex-1 text-[14.5px] font-semibold tracking-tight">Kito</div>
        <IconButton title={t('Sync now')} onClick={() => void api.syncNow().catch(() => undefined)}>
          {syncing ? <Spinner /> : <RefreshCw size={15} />}
        </IconButton>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {settings?.unifiedInbox !== false && (
          <Section
            title={t('All accounts')}
            storageKey="octo.section.unified"
            defaultOpen={true}
            first
            right={c?.inboxUnread ? <span className="pr-1 text-[11.5px] tabular-nums text-muted">{c.inboxUnread > 999 ? '999+' : c.inboxUnread}</span> : undefined}
          >
            <Item icon={<Inbox size={15} />} label={settings?.smartInbox === false ? t('Inbox') : t('Smart Inbox')} count={c?.inboxUnread} refTo={{ kind: 'smart' }} />
            {settings?.smartInbox !== false && (
              <div className="ml-3 border-l border-line/70 pl-1.5">
                <Item compact icon={<Users size={14} />} label={t('People')} count={c?.categories.people} refTo={{ kind: 'category', category: 'people' }} color="var(--people)" dim />
                <Item compact icon={<Bell size={14} />} label={t('Notifications')} count={c?.categories.notification} refTo={{ kind: 'category', category: 'notification' }} color="var(--notification)" dim />
                <Item compact icon={<Newspaper size={14} />} label={t('Newsletters')} count={c?.categories.newsletter} refTo={{ kind: 'category', category: 'newsletter' }} color="var(--newsletter)" dim />
              </div>
            )}
            {!!c?.newsenders && <Item icon={<ShieldQuestion size={15} />} label={t('New senders')} count={c.newsenders} refTo={{ kind: 'newsenders' }} color="var(--warning)" />}
            <Item icon={<Pin size={15} />} label={t('Pinned')} count={c?.pinned} refTo={{ kind: 'pinned' }} color="var(--pin)" />
            <Item icon={<Clock size={15} />} label={t('Snoozed')} count={c?.snoozed} refTo={{ kind: 'snoozed' }} />
            <Item icon={<Coffee size={15} />} label={t('Set Aside')} count={c?.setaside} refTo={{ kind: 'setaside' }} />
            <Item icon={<AlarmClock size={15} />} label={t('Reminders')} count={c?.reminders} refTo={{ kind: 'reminders' }} />
            <Item icon={<Send size={15} />} label={t('Scheduled')} count={c?.scheduled} refTo={{ kind: 'scheduled' }} />
            <Item icon={<FileEdit size={15} />} label={t('Drafts')} count={c?.drafts} refTo={{ kind: 'local-drafts' }} />
            <Item icon={<Send size={15} />} label={t('Sent')} refTo={{ kind: 'unified', role: 'sent' }} dim />
            <Item icon={<Archive size={15} />} label={t('Archive')} refTo={{ kind: 'unified', role: 'archive' }} dim />
            <Item icon={<TriangleAlert size={15} />} label={t('Spam')} refTo={{ kind: 'unified', role: 'junk' }} dim />
            <Item icon={<Trash2 size={15} />} label={t('Trash')} refTo={{ kind: 'unified', role: 'trash' }} dim />
          </Section>
        )}

        {smartFolders.length > 0 && (
          <Section title={t('Smart folders')}>
            {smartFolders.map((sf) => (
              <Item
                key={sf.id}
                compact
                icon={<Search size={14} />}
                label={sf.name}
                refTo={{ kind: 'smartfolder', id: sf.id }}
                onContext={(e) => {
                  e.preventDefault()
                  if (window.confirm(t('Delete the smart folder “{name}”? (messages stay)', { name: sf.name }))) void api.deleteSmartFolder(sf.id)
                }}
              />
            ))}
          </Section>
        )}

        {accounts.length > 0 && (
          <div className={settings?.unifiedInbox === false && smartFolders.length === 0 ? 'mt-1' : 'mt-3.5'}>
            <div className="px-2 pb-1 text-[12px] font-medium text-muted">{t('Accounts')}</div>
            {accounts.map((a) => (
              <AccountBlock
                key={a.id}
                account={a}
                folders={folders.filter((f) => f.account_id === a.id)}
                defaultOpen={accounts.length === 1}
              />
            ))}
          </div>
        )}
      </nav>

      <div className="border-t border-line px-2 py-2">
        {server && !server.online && (
          <button onClick={() => setView('settings')} className="mb-1.5 flex w-full items-center gap-2 rounded-lg bg-warning/15 px-2.5 py-1.5 text-left text-[12px] text-warning" title={server.url}>
            <TriangleAlert size={14} /> <span className="truncate">{t('No connection to the home server')}</span>
          </button>
        )}
        {errors.length > 0 && (
          <button onClick={() => setView('settings')} className="mb-1.5 flex w-full items-center gap-2 rounded-lg bg-danger/10 px-2.5 py-1.5 text-left text-[12px] text-danger">
            <TriangleAlert size={14} /> <span className="truncate">{errors[0].email}: {errors[0].error}</span>
          </button>
        )}
        <div className="flex items-center justify-between">
          <IconButton title={t('Ask AI about your mail')} active={view === 'ask'} onClick={() => setView('ask')}>
            <Sparkles size={16} />
          </IconButton>
          <IconButton title={t('To-Do list')} active={view === 'todos'} onClick={() => setView('todos')} className="relative">
            <CheckSquare size={16} />
            {openTodos > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9.5px] font-bold text-accent-fg tabular-nums">
                {openTodos > 99 ? '99+' : openTodos}
              </span>
            )}
          </IconButton>
          <IconButton title={t('Subscriptions')} active={view === 'subscriptions'} onClick={() => setView('subscriptions')}>
            <MailCheck size={16} />
          </IconButton>
          <IconButton title={t('Calendar')} active={view === 'calendar'} onClick={() => setView('calendar')}>
            <CalendarDays size={16} />
          </IconButton>
          <IconButton title={t('Contacts')} active={view === 'contacts'} onClick={() => setView('contacts')}>
            <Contact size={16} />
          </IconButton>
          <IconButton title={t('Settings')} active={view === 'settings'} onClick={() => setView('settings')}>
            <Settings size={16} />
          </IconButton>
        </div>
      </div>
    </aside>
  )
}
