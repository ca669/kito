import { PenSquare } from 'lucide-react'
import { Component, type ErrorInfo, lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react'
import CommandPalette from './components/CommandPalette'
import Composer from './components/Composer'
import MeetingBanner from './components/MeetingBanner'
import OpenTalkHostModal from './components/OpenTalkHostModal'
import UpdateBanner from './components/UpdateBanner'
import { MovePicker, SnoozePicker } from './components/Pickers'
import Sidebar from './components/Sidebar'
import ShortcutsModal from './components/ShortcutsModal'
import TaskModal from './components/TaskModal'
import ThreadList from './components/ThreadList'
import ThreadView from './components/ThreadView'
import Toasts from './components/Toasts'
import { PromptHost, Spinner } from './components/ui'
import { api } from './lib/api'
import { useNarrow } from './lib/narrow'
import { applyTheme, type ComposerRequest, useStore } from './lib/store'
import { syncLanguage } from './lib/lang'
import { t } from '../../shared/i18n'
import AccountWizard from './views/AccountWizard'
import AskView from './views/AskView'

const SettingsView = lazy(() => import('./views/SettingsView'))
const CalendarView = lazy(() => import('./views/CalendarView'))
const ContactsView = lazy(() => import('./views/ContactsView'))
const SubscriptionsView = lazy(() => import('./views/SubscriptionsView'))
const TodosView = lazy(() => import('./views/TodosView'))

function isTyping(e: KeyboardEvent): boolean {
  const el = e.target as HTMLElement | null
  if (!el) return false
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable
}

function useShortcuts() {
  const gPressed = useRef(0)
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const st = useStore.getState()
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault()
        st.setView(st.view === 'settings' ? 'mail' : 'settings')
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        useStore.setState({ palette: !st.palette })
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') {
        e.preventDefault()
        st.compose({ mode: 'new' })
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && !isTyping(e)) {
        e.preventDefault()
        st.setView('mail')
        st.setSearchOpen(true)
        requestAnimationFrame(() => document.getElementById('octo-search')?.focus())
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r' && !e.shiftKey && !e.altKey) {
        if (st.view === 'mail' && !st.palette && !st.snoozeFor && !st.moveFor && !(st.composer && !st.composer.inline)) {
          const sel = st.threads.find((t) => t.thread_id === st.selected)
          if (sel) {
            e.preventDefault()
            st.compose({ mode: 'reply', messageId: sel.latest_message_id, threadId: sel.thread_id })
          }
        }
        return
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !isTyping(e)) {
        const last = [...st.toasts].reverse().find((t) => t.undo)
        if (last) {
          e.preventDefault()
          st.dismiss(last.id)
          void st.undo(last.undo!)
        }
        return
      }
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return
      if (st.palette || st.snoozeFor || st.moveFor || (st.composer && !st.composer.inline)) return
      if (e.key === '?') {
        e.preventDefault()
        useStore.setState({ shortcutsOpen: !st.shortcutsOpen })
        return
      }
      if (st.view !== 'mail' && !['c', '/', 'g'].includes(e.key) && gPressed.current === 0) return

      const key = e.key
      const list = st.threads
      const idx = list.findIndex((t) => t.thread_id === st.selected)
      const sel = list[idx]
      const go = (d: number) => {
        const next = list[Math.max(0, Math.min(list.length - 1, (idx < 0 ? -1 : idx) + d))]
        if (next) st.select(next.thread_id)
      }
      if (Date.now() - gPressed.current < 1200) {
        gPressed.current = 0
        const map: Record<string, Parameters<typeof st.setMailbox>[0]> = {
          i: { kind: 'smart' }, s: { kind: 'unified', role: 'sent' }, d: { kind: 'local-drafts' }, p: { kind: 'pinned' },
          z: { kind: 'snoozed' }, a: { kind: 'unified', role: 'archive' }, t: { kind: 'unified', role: 'trash' }, n: { kind: 'newsenders' },
        }
        if (map[key]) {
          e.preventDefault()
          st.setMailbox(map[key])
        } else if (key === 'c') st.setView('calendar')
        else if (key === 'u') st.setView('subscriptions')
        else if (key === 'o') st.setView('todos')
        return
      }
      switch (key) {
        case 'g': gPressed.current = Date.now(); return
        case 'c': e.preventDefault(); st.compose({ mode: 'new' }); return
        case '/':
          e.preventDefault()
          st.setView('mail')
          st.setSearchOpen(true)
          requestAnimationFrame(() => document.getElementById('octo-search')?.focus())
          return
        case 'j': case 'ArrowDown': e.preventDefault(); go(1); return
        case 'k': case 'ArrowUp': e.preventDefault(); go(-1); return
        case 'e': case 'd': if (st.targets().length) void st.act('archive'); return
        case '#': case 'Delete': if (st.targets().length) void st.act('trash'); return
        case 's': if (sel) void st.act(sel.pinned ? 'unpin' : 'pin'); return
        case 'h': case 'b': if (st.targets().length) useStore.setState({ snoozeFor: st.targets(), pickerMode: 'snooze' }); return
        case 'v': if (st.targets().length) useStore.setState({ moveFor: st.targets() }); return
        case 'u': if (sel) void st.act(sel.unread ? 'read' : 'unread'); return
        case 'I': if (st.targets().length) void st.act('read'); return
        case 'm': if (sel) void st.act(sel.muted ? 'unmute' : 'mute'); return
        case 'n':
          if (sel) {
            e.preventDefault()
            useStore.setState({ noteEditingFor: sel.thread_id })
          }
          return
        case 'x': if (sel) st.toggleCheck(sel.thread_id); return
        case '!': if (st.targets().length) void st.act('spam'); return
        case 'r': if (sel) st.compose({ mode: 'replyall', messageId: sel.latest_message_id, threadId: sel.thread_id }); return
        case 'a': if (sel) st.compose({ mode: 'replyall', messageId: sel.latest_message_id, threadId: sel.thread_id }); return
        case 'f': if (sel) st.compose({ mode: 'forward', messageId: sel.latest_message_id, threadId: sel.thread_id }); return
        case 't':
          if (sel) {
            e.preventDefault()
            useStore.setState({
              taskFor: {
                threadId: sel.thread_id,
                subject: sel.subject || '',
                from: sel.from.name ? `${sel.from.name} <${sel.from.email}>` : sel.from.email,
                snippet: sel.snippet || '',
              },
            })
          }
          return
        case 'Escape': if (st.checked.length) st.clearChecks(); else st.select(null); return
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])
}

/** Phone layout: the system back button closes the drawer / goes from a conversation back to the list. */
function usePhoneHistory(narrow: boolean) {
  const selected = useStore((s) => s.selected)
  const drawer = useStore((s) => s.drawer)
  useEffect(() => {
    if (!narrow) return
    const onPop = () => {
      const st = useStore.getState()
      if (st.drawer) useStore.setState({ drawer: false })
      else if (st.selected !== null) st.select(null)
      else if (st.view !== 'mail') st.setView('mail')
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [narrow])
  useEffect(() => {
    if (narrow && (selected !== null || drawer) && history.state?.octo !== 'pane') history.pushState({ octo: 'pane' }, '')
  }, [narrow, selected, drawer])
}

class ViewErrorBoundary extends Component<{ viewKey: string; children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Kito UI error]', error, info.componentStack)
  }
  componentDidUpdate(prevProps: { viewKey: string }) {
    if (prevProps.viewKey !== this.props.viewKey && this.state.error) {
      this.setState({ error: null })
    }
  }
  render() {
    if (this.state.error) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
          <div className="text-[15px] font-semibold text-danger">{this.state.error.message || 'Unexpected UI error'}</div>
          <button
            onClick={() => this.setState({ error: null })}
            className="rounded-lg border border-line bg-surface px-3 py-1.5 text-[13px] hover:bg-hover"
          >
            {t('Retry')}
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

function ComposeWindowShell({ id }: { id: string }) {
  const [req, setReq] = useState<ComposerRequest | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [s, r] = await Promise.all([
        api.getSettings(),
        window.octo.getComposeRequest(id) as Promise<ComposerRequest | null>,
      ])
      if (cancelled) {
        return
      }
      syncLanguage(s.language)
      applyTheme(s)
      useStore.setState({ settings: s })
      setReq(r)
      setReady(true)
    })()
    return () => {
      cancelled = true
    }
  }, [id])

  if (!ready) {
    return <div className="flex h-full items-center justify-center bg-surface text-muted"><Spinner /></div>
  }
  if (!req) {
    return null
  }
  return (
    <div className="h-full w-full bg-surface">
      <Composer request={{ ...req, inline: false }} standalone />
      <Toasts />
      <PromptHost />
    </div>
  )
}

export default function App() {
  const composeWindowId = new URLSearchParams(location.search).get('composeWindow')
  if (composeWindowId) {
    return <ComposeWindowShell id={composeWindowId} />
  }
  return <MainApp />
}

function MainApp() {
  const { ready, view, accounts, composer, selected, boot, setView, mailbox, drawer, shortcutsOpen } = useStore()
  const narrow = useNarrow()
  useShortcuts()
  usePhoneHistory(narrow)
  // picking a place in the drawer closes it
  useEffect(() => useStore.setState({ drawer: false }), [mailbox, view, composer?.key])

  useEffect(() => {
    void boot()
    const offLink = window.octo.on('deep-link', async (p: { kind: string; id: number }) => {
      const st = useStore.getState()
      if (p.kind === 'draft') st.compose({ mode: 'edit', draftId: p.id, inline: false })
      else if (p.kind === 'thread') (st.setView('mail'), st.select(p.id))
      else if (p.kind === 'message') {
        const m = await api.getMessage(p.id)
        if (m) (st.setView('mail'), st.select(m.thread_id))
      }
    })
    const offCmd = window.octo.on('command', (c: string) => {
      if (c === 'compose') useStore.getState().compose({ mode: 'new' })
      else if (c === 'calendar') useStore.getState().setView('calendar')
    })
    return () => {
      offLink()
      offCmd()
    }
  }, [])

  if (!ready) return <div className="flex h-full items-center justify-center text-muted"><Spinner /></div>
  if (!accounts.length) return (
    <>
      <AccountWizard welcome onDone={() => void useStore.getState().refreshMeta().then(() => useStore.getState().refreshList())} />
      <Toasts />
      <PromptHost />
    </>
  )

  // a reply composer for a conversation that is not on screen shows as a window instead
  const floatingComposer = composer && (!composer.inline || composer.threadId !== selected || view !== 'mail')

  const phoneThread = narrow && selected !== null

  return (
    <div className="flex h-full">
      {!narrow && <Sidebar />}
      {narrow && drawer && (
        <div className="fixed inset-0 z-40 flex bg-black/40" onMouseDown={() => useStore.setState({ drawer: false })}>
          <div className="anim-drawer h-full max-w-[85vw]" onMouseDown={(e) => e.stopPropagation()}>
            <Sidebar />
          </div>
        </div>
      )}
      <main className="flex min-w-0 flex-1 flex-col">
        <MeetingBanner />
        <UpdateBanner />
        <ViewErrorBoundary viewKey={view}>
          {view === 'mail' && (
            <div className="relative flex min-h-0 flex-1">
              {!phoneThread && <ThreadList />}
              {(!narrow || phoneThread) && <ThreadView />}
              {narrow && !phoneThread && (
                <button
                  title={t('New message')}
                  onClick={() => useStore.getState().compose({ mode: 'new' })}
                  className="absolute bottom-5 right-5 z-20 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent text-accent-fg"
                  style={{ boxShadow: 'var(--shadow)' }}
                >
                  <PenSquare size={22} />
                </button>
              )}
            </div>
          )}
          <Suspense fallback={<div className="flex flex-1 items-center justify-center text-muted"><Spinner /></div>}>
            {view === 'settings' && <SettingsView />}
            {view === 'calendar' && <CalendarView />}
            {view === 'contacts' && <ContactsView />}
            {view === 'subscriptions' && <SubscriptionsView />}
            {view === 'todos' && <TodosView />}
          </Suspense>
          {view === 'ask' && <AskView />}
        </ViewErrorBoundary>
      </main>
      {floatingComposer && <Composer key={composer.key} request={{ ...composer, inline: false }} />}
      <SnoozePicker />
      <MovePicker />
      <TaskModal />
      <OpenTalkHostModal />
      <ShortcutsModal open={shortcutsOpen} onClose={() => useStore.setState({ shortcutsOpen: false })} />
      <CommandPalette />
      <Toasts />
      <PromptHost />
    </div>
  )
}
