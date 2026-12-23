import {
    Check, CheckSquare, ExternalLink, Mail, Plus, Trash2,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { TodoItem } from '../../../shared/types'
import { t, tp } from '../../../shared/i18n'
import { api, errorText } from '../lib/api'
import { listDate } from '../lib/format'
import { useStore } from '../lib/store'
import DrawerButton from '../components/DrawerButton'
import { Button, cx, Empty, IconButton, Spinner } from '../components/ui'

type FilterKey = 'open' | 'done' | 'all'

export default function TodosView() {
    const { setView, select, toast } = useStore()
    const [items, setItems] = useState<TodoItem[]>([])
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState<FilterKey>('open')
    const [draft, setDraft] = useState('')
    const [adding, setAdding] = useState(false)

    const load = useCallback(async () => {
        try {
            const list = await api.listTodos('all')
            setItems(list)
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        } finally {
            setLoading(false)
        }
    }, [toast])

    useEffect(() => {
        void load()
        return window.octo.on('core-event', (ev: { type: string }) => {
            if (ev.type === 'todos-changed') {
                void load()
            }
        })
    }, [load])

    const counts = useMemo(() => {
        const open = items.filter((i) => !i.done).length
        const done = items.length - open
        return { open, done }
    }, [items])

    const visible = useMemo(() => {
        if (filter === 'open') {
            return items.filter((i) => !i.done)
        }
        if (filter === 'done') {
            return items.filter((i) => i.done)
        }
        return items
    }, [items, filter])

    const submitNew = async () => {
        const title = draft.trim()
        if (!title) {
            return
        }
        setAdding(true)
        try {
            await api.addTodo({ title })
            setDraft('')
            await load()
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        } finally {
            setAdding(false)
        }
    }

    const handleToggle = async (item: TodoItem) => {
        try {
            await api.toggleTodo(item.id, !item.done)
            await load()
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        }
    }

    const handleDelete = async (id: number) => {
        try {
            await api.deleteTodo(id)
            await load()
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        }
    }

    const handleClearCompleted = async () => {
        try {
            const n = await api.clearCompletedTodos()
            if (n > 0) {
                toast({ level: 'success', message: tp(n, 'Cleared {n} completed to-do', 'Cleared {n} completed to-dos') })
            }
            await load()
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        }
    }

    return (
        <div className="flex h-full min-w-0 flex-1 flex-col bg-bg">
            <div className="titlebar-drag flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-5 max-md:px-3">
                <DrawerButton />
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <CheckSquare size={16} />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold leading-tight text-fg">{t('To-Do list')}</div>
                    <div className="truncate text-[12px] text-muted">
                        {tp(counts.open, '{n} open task', '{n} open tasks')}
                        {counts.done > 0 && ` · ${t('{n} completed', { n: counts.done })}`}
                    </div>
                </div>
                {counts.done > 0 && (
                    <Button size="sm" variant="ghost" onClick={() => void handleClearCompleted()}>
                        {t('Clear completed')}
                    </Button>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-b border-line bg-surface/60 px-5 py-2.5 max-md:px-3">
                <div className="flex min-w-[220px] flex-1 max-w-[480px] items-center gap-2">
                    <input
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                                e.preventDefault()
                                void submitNew()
                            }
                        }}
                        placeholder={t('Add a to-do…')}
                        className="h-8 flex-1 rounded-lg border border-line bg-surface px-3 text-[13px] text-fg outline-none placeholder:text-faint focus:border-accent"
                    />
                    <Button size="sm" variant="primary" disabled={adding || !draft.trim()} onClick={() => void submitNew()}>
                        <Plus size={14} /> {t('Add')}
                    </Button>
                </div>

                <div className="ml-auto inline-flex items-center gap-1 rounded-xl border border-line bg-surface-2/80 p-0.5">
                    {([
                        ['open', t('Open')],
                        ['done', t('Completed')],
                        ['all', t('All')],
                    ] as [FilterKey, string][]).map(([k, label]) => (
                        <button
                            key={k}
                            type="button"
                            onClick={() => setFilter(k)}
                            className={cx(
                                'rounded-lg px-2.5 py-1 text-[12px] transition-colors',
                                filter === k ? 'bg-surface font-medium text-fg shadow-xs' : 'text-muted hover:text-fg',
                            )}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 max-md:px-3">
                <div className="mx-auto flex max-w-[880px] flex-col gap-2">
                    {loading && items.length === 0 ? (
                        <div className="flex items-center justify-center py-16 text-muted">
                            <Spinner />
                        </div>
                    ) : visible.length === 0 ? (
                        <Empty
                            icon={<CheckSquare size={40} className="text-faint" />}
                            title={filter === 'open' ? t('No open to-dos') : t('No to-dos here')}
                            hint={t('Add tasks above or click the checkbox next to any action item in an AI email summary.')}
                        />
                    ) : (
                        visible.map((item) => (
                            <div
                                key={item.id}
                                className={cx(
                                    'group flex items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3 transition-colors hover:border-accent/40',
                                    item.done && 'opacity-70',
                                )}
                            >
                                <button
                                    type="button"
                                    onClick={() => void handleToggle(item)}
                                    title={item.done ? t('Mark as open') : t('Mark as done')}
                                    className={cx(
                                        'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                                        item.done
                                            ? 'border-success bg-success text-white'
                                            : 'border-line bg-surface-2 text-transparent hover:border-accent',
                                    )}
                                >
                                    <Check size={12} />
                                </button>
                                <div className="min-w-0 flex-1">
                                    <div className={cx('text-[13.5px] leading-snug text-fg', item.done && 'line-through text-muted')}>
                                        {item.title}
                                    </div>
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-muted">
                                        {item.thread_id && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setView('mail')
                                                    select(item.thread_id!)
                                                }}
                                                className="inline-flex max-w-[360px] items-center gap-1 rounded-md bg-accent-soft px-2 py-0.5 text-accent hover:underline"
                                            >
                                                <Mail size={11} className="shrink-0" />
                                                <span className="truncate">{item.thread_subject || t('Open conversation')}</span>
                                            </button>
                                        )}
                                        <span>{listDate(item.created_at)}</span>
                                    </div>
                                </div>
                                <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 max-md:opacity-100">
                                    <IconButton
                                        size="sm"
                                        title={t('Send to task integration…')}
                                        onClick={() =>
                                            useStore.setState({
                                                taskFor: {
                                                    threadId: item.thread_id ?? 0,
                                                    subject: item.title,
                                                    from: item.from_email || '',
                                                    snippet: item.thread_subject ? `${t('From email:')} ${item.thread_subject}` : '',
                                                },
                                            })
                                        }
                                    >
                                        <ExternalLink size={14} />
                                    </IconButton>
                                    <IconButton
                                        size="sm"
                                        danger
                                        title={t('Delete')}
                                        onClick={() => void handleDelete(item.id)}
                                    >
                                        <Trash2 size={14} />
                                    </IconButton>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    )
}
