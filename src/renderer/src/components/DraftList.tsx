import { PenLine, Send, Trash2, TriangleAlert, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { DraftView, ThreadSummary } from '../../../shared/types'
import { formatWhen } from '../../../shared/when'
import { api, errorText } from '../lib/api'
import { listDate } from '../lib/format'
import { useStore } from '../lib/store'
import { cx, Empty, IconButton, Menu, type MenuItem } from './ui'
import DrawerButton from './DrawerButton'
import { NoDrafts, NoScheduled } from './illustrations'
import { t } from '../../../shared/i18n'

type DraftDragAction = 'delete' | 'cancel'
type DraftDragSweep = { action: DraftDragAction; startIndex: number; currentIndex: number }

export default function DraftList({
  kind,
  accountId,
  folderId,
}: {
  kind: 'scheduled' | 'local-drafts'
  accountId?: number
  folderId?: number
}) {
  const [items, setItems] = useState<DraftView[]>([])
  const [remote, setRemote] = useState<ThreadSummary[]>([])
  const [drag, setDrag] = useState<DraftDragSweep | null>(null)
  const [menu, setMenu] = useState<{ x: number; y: number; d: DraftView } | null>(null)
  const dragRef = useRef<DraftDragSweep | null>(null)
  const itemsRef = useRef<DraftView[]>([])
  const parentRef = useRef<HTMLDivElement>(null)
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const { accounts, compose, toast } = useStore()
  itemsRef.current = items
  const acc = accountId != null ? accounts.find((a) => a.id === accountId) : null

  const load = useCallback(async () => {
    const raw = kind === 'scheduled' ? await api.scheduled() : await api.listDrafts(['draft', 'failed'])
    setItems(accountId != null ? raw.filter((d) => d.account_id === accountId) : raw)
    if (folderId != null && kind === 'local-drafts') {
      setRemote(await api.listThreads({ kind: 'folder', folderId }, { limit: 100 }))
    } else {
      setRemote([])
    }
  }, [kind, accountId, folderId])
  useEffect(() => {
    void load()
    return window.octo.on('core-event', (e: { type: string }) => {
      if (e.type === 'drafts-changed' || e.type === 'mailbox-changed') void load()
    })
  }, [load])

  const guard = useCallback(async (fn: () => Promise<unknown>, ok?: string) => {
    try {
      await fn()
      if (ok) toast({ level: 'success', message: ok })
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    void load()
  }, [load, toast])

  useEffect(() => {
    if (!drag) return
    let raf = 0
    const updateFromPoint = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-draft-index]')
      if (!el) return
      const idx = Number(el.dataset.draftIndex)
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
      const targets = itemsRef.current.slice(lo, hi + 1)
      if (!targets.length) return
      if (cur.action === 'delete') {
        void guard(() => Promise.all(targets.map((d) => api.deleteDraft(d.id))), t('Deleted'))
      } else {
        void guard(() => Promise.all(targets.map((d) => api.cancelSend(d.id))), t('Sending cancelled'))
      }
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
  }, [!!drag, guard])

  const startDrag = (action: DraftDragAction, idx: number, e: React.PointerEvent) => {
    if (e.button !== 0) return
    e.stopPropagation()
    e.preventDefault()
    pointerPosRef.current = { x: e.clientX, y: e.clientY }
    const next: DraftDragSweep = { action, startIndex: idx, currentIndex: idx }
    dragRef.current = next
    setDrag(next)
  }

  const updateDragIndex = (idx: number) => {
    if (!dragRef.current || dragRef.current.currentIndex === idx) return
    const next = { ...dragRef.current, currentIndex: idx }
    dragRef.current = next
    setDrag(next)
  }

  const dragRange = drag ? { lo: Math.min(drag.startIndex, drag.currentIndex), hi: Math.max(drag.startIndex, drag.currentIndex) } : null
  const dragCount = dragRange ? dragRange.hi - dragRange.lo + 1 : 0

  return (
    <section className="flex h-full w-[400px] shrink-0 flex-col border-r border-line bg-surface max-md:w-full max-md:shrink max-md:border-r-0">
      <div className="titlebar-drag flex h-14 shrink-0 items-center gap-1.5 px-4 max-md:px-2">
        <DrawerButton />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-fg">
            {kind === 'scheduled' ? t('Scheduled to send') : t('Drafts')}
          </div>
          {acc && <div className="truncate text-[11.5px] text-muted">{acc.label?.trim() || acc.email}</div>}
        </div>
        <IconButton title={t('New message')} onClick={() => compose({ mode: 'new' })}>
          <PenLine size={16} />
        </IconButton>
      </div>
      <div ref={parentRef} className={cx('min-h-0 flex-1 overflow-y-auto', drag && 'select-none')}>
        {items.length === 0 && remote.length === 0 ? (
          <Empty icon={kind === 'scheduled' ? <NoScheduled /> : <NoDrafts />} title={kind === 'scheduled' ? t('Nothing waiting to be sent') : t('No drafts')} />
        ) : (
          <>
          {items.map((d, idx) => {
            const inDrag = drag && dragRange && idx >= dragRange.lo && idx <= dragRange.hi
            const dragTone = inDrag ? drag.action : null
            const rowBg = dragTone === 'delete'
              ? 'bg-danger/15'
              : dragTone === 'cancel'
                ? 'bg-accent-soft'
                : 'hover:bg-hover'
            return (
              <div
                key={d.id}
                data-draft-index={idx}
                onClick={() => compose({ mode: 'edit', draftId: d.id, inline: false })}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setMenu({ x: e.clientX, y: e.clientY, d })
                }}
                onPointerEnter={() => drag && updateDragIndex(idx)}
                className={cx('group relative flex cursor-default gap-2 border-b border-line/60 py-2.5 pl-1.5 pr-3.5 transition-colors', rowBg)}
              >
                <div className="relative flex w-5 shrink-0 items-center justify-center">
                  <div
                    className={cx(
                      'absolute inset-0 flex flex-col items-center justify-center gap-0.5 transition-opacity',
                      dragTone ? 'opacity-100 pointer-events-auto' : drag ? 'opacity-0 pointer-events-none' : 'opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto',
                    )}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {d.status === 'scheduled' ? (
                      <button
                        type="button"
                        title={t('Cancel sending (moves back to Drafts)')}
                        onPointerDown={(e) => startDrag('cancel', idx, e)}
                        className={cx(
                          'flex h-[19px] w-[19px] items-center justify-center rounded-full transition-colors',
                          dragTone === 'cancel'
                            ? 'bg-accent text-accent-fg'
                            : 'text-muted hover:bg-accent-soft hover:text-accent',
                        )}
                      >
                        <Undo2 size={12} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        title={t('Send now')}
                        onClick={() => void guard(() => api.sendDraft(d.id), t('Sending…'))}
                        className="flex h-[19px] w-[19px] items-center justify-center rounded-full text-muted transition-colors hover:bg-success/15 hover:text-success"
                      >
                        <Send size={11} />
                      </button>
                    )}
                    <button
                      type="button"
                      title={t('Delete')}
                      onPointerDown={(e) => startDrag('delete', idx, e)}
                      className={cx(
                        'flex h-[19px] w-[19px] items-center justify-center rounded-full transition-colors',
                        dragTone === 'delete'
                          ? 'bg-danger text-white'
                          : 'text-muted hover:bg-danger/15 hover:text-danger',
                      )}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13.5px] font-medium">{d.to.map((a) => a.name || a.email).join(', ') || t('(no recipients)')}</span>
                    <span className="flex-1" />
                    <span className={cx('shrink-0 text-[12px]', d.status === 'failed' ? 'text-danger' : d.status === 'scheduled' ? 'text-accent' : 'text-muted')}>
                      {d.status === 'scheduled' && d.send_at ? formatWhen(d.send_at) : d.status === 'failed' ? t('failed') : d.status === 'sending' ? t('sending…') : listDate(d.updated_at)}
                    </span>
                  </div>
                  <div className="truncate text-[13px]">{d.subject || t('(no subject)')}</div>
                  {d.error && <div className="mt-0.5 flex items-center gap-1 text-[12px] text-danger"><TriangleAlert size={12} /> {d.error}</div>}
                </div>
              </div>
            )
          })}
          {remote.map((th) => (
            <div
              key={`remote-${th.thread_id}`}
              onClick={async () => {
                try {
                  const adopted = await api.adoptServerDraft(th.latest_message_id)
                  compose({ mode: 'edit', draftId: adopted.id, inline: false })
                  void load()
                } catch (e) {
                  toast({ level: 'error', message: errorText(e) })
                }
              }}
              className="group relative flex cursor-default gap-2 border-b border-line/60 py-2.5 pl-7 pr-3.5 transition-colors hover:bg-hover"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13.5px] font-medium">
                    {th.participants.map((a) => a.name || a.email).join(', ') || t('(no recipients)')}
                  </span>
                  <span className="flex-1" />
                  <span className="shrink-0 text-[12px] text-muted">{listDate(th.last_date)}</span>
                </div>
                <div className="truncate text-[13px]">{th.subject || t('(no subject)')}</div>
              </div>
            </div>
          ))}
          </>
        )}
      </div>
      {drag && dragCount > 1 && (
        <div
          className={cx(
            'pointer-events-none flex items-center justify-center gap-2 border-t px-3 py-1.5 text-[12.5px] font-medium',
            drag.action === 'delete'
              ? 'border-danger/30 bg-danger/15 text-danger'
              : 'border-accent/30 bg-accent-soft text-accent',
          )}
        >
          {drag.action === 'delete' ? <Trash2 size={14} /> : <Undo2 size={14} />}
          <span>
            {drag.action === 'delete' ? t('Delete') : t('Cancel sending (moves back to Drafts)')} ({dragCount})
          </span>
        </div>
      )}
      <Menu
        items={menu ? ([
          { label: t('Edit'), icon: <PenLine size={14} />, onClick: () => compose({ mode: 'edit', draftId: menu.d.id, inline: false }) },
          menu.d.status === 'scheduled'
            ? { label: t('Cancel sending (moves back to Drafts)'), icon: <Undo2 size={14} />, onClick: () => void guard(() => api.cancelSend(menu.d.id), t('Sending cancelled')) }
            : { label: t('Send now'), icon: <Send size={14} />, onClick: () => void guard(() => api.sendDraft(menu.d.id), t('Sending…')) },
          { separator: true, label: '' },
          { label: t('Delete'), icon: <Trash2 size={14} />, danger: true, onClick: () => void guard(() => api.deleteDraft(menu.d.id), t('Deleted')) },
        ] satisfies MenuItem[]) : []}
        anchor={menu ? { x: menu.x, y: menu.y } : null}
        onClose={() => setMenu(null)}
      />
    </section>
  )
}
