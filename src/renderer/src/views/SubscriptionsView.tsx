import {
    Archive, Ban, Check, ExternalLink, Mail, MailCheck, Newspaper, RefreshCw, Search, ShieldCheck, Sparkles, X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { SubscriptionSummary } from '../../../shared/types'
import { t, tp } from '../../../shared/i18n'
import { api, errorText } from '../lib/api'
import { listDate } from '../lib/format'
import { useStore } from '../lib/store'
import DrawerButton from '../components/DrawerButton'
import { Avatar, Button, cx, Empty, IconButton, Spinner } from '../components/ui'

type SortKey = 'volume' | 'unread' | 'recent' | 'read_rate'
type FilterKey = 'all' | 'active' | 'unread' | 'unsubscribed'

export default function SubscriptionsView() {
    const { setMailbox, toast, accounts } = useStore()
    const [list, setList] = useState<SubscriptionSummary[]>([])
    const [loading, setLoading] = useState(true)
    const [query, setQuery] = useState('')
    const [sort, setSort] = useState<SortKey>('volume')
    const [filter, setFilter] = useState<FilterKey>('active')
    const [accountId, setAccountId] = useState<number | null>(null)
    const [busyEmail, setBusyEmail] = useState<string | null>(null)

    const load = useCallback(async () => {
        setLoading(true)
        try {
            const rows = await api.listSubscriptions(accountId)
            setList(rows)
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        } finally {
            setLoading(false)
        }
    }, [accountId, toast])

    useEffect(() => {
        void load()
    }, [load])

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase()
        const rows = list.filter((s) => {
            if (filter === 'active' && (s.unsubscribed || s.status === 'blocked')) {
                return false
            }
            if (filter === 'unread' && s.unread === 0) {
                return false
            }
            if (filter === 'unsubscribed' && !s.unsubscribed && s.status !== 'blocked') {
                return false
            }
            if (!q) {
                return true
            }
            return (
                s.email.toLowerCase().includes(q) ||
                (s.name || '').toLowerCase().includes(q) ||
                s.domain.toLowerCase().includes(q)
            )
        })
        return [...rows].sort((a, b) => {
            switch (sort) {
                case 'unread':
                    return b.unread - a.unread || b.total - a.total
                case 'recent':
                    return b.last_date - a.last_date
                case 'read_rate':
                    return a.read_rate - b.read_rate || b.total - a.total
                case 'volume':
                default:
                    return b.total - a.total || b.last_date - a.last_date
            }
        })
    }, [list, query, sort, filter])

    const stats = useMemo(() => {
        const active = list.filter((s) => !s.unsubscribed && s.status !== 'blocked')
        const totalUnread = active.reduce((acc, s) => acc + s.unread, 0)
        const neverRead = active.filter((s) => s.total >= 2 && s.read_rate === 0).length
        return { activeCount: active.length, totalUnread, neverRead }
    }, [list])

    const handleUnsubscribe = async (sub: SubscriptionSummary, alsoArchive: boolean) => {
        setBusyEmail(sub.email)
        try {
            if (sub.has_unsubscribe) {
                await api.unsubscribe([sub.latest_thread_id])
            }
            if (alsoArchive) {
                const res = await api.archiveFromSender(sub.email)
                toast({
                    level: 'success',
                    message: sub.has_unsubscribe
                        ? t('Unsubscribed and archived mail from {sender}', { sender: sub.name || sub.email })
                        : t('Archived mail from {sender}', { sender: sub.name || sub.email }),
                    undo: res.undo,
                })
            } else {
                toast({
                    level: 'success',
                    message: t('Unsubscribed from {sender}', { sender: sub.name || sub.email }),
                })
            }
            await load()
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        } finally {
            setBusyEmail(null)
        }
    }

    const handleArchiveAll = async (sub: SubscriptionSummary) => {
        setBusyEmail(sub.email)
        try {
            const res = await api.archiveFromSender(sub.email)
            toast({
                level: res.affected > 0 ? 'success' : 'info',
                message: res.message || t('Archived mail from {sender}', { sender: sub.name || sub.email }),
                undo: res.undo,
            })
            await load()
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        } finally {
            setBusyEmail(null)
        }
    }

    const handleBlock = async (sub: SubscriptionSummary) => {
        setBusyEmail(sub.email)
        try {
            const res = await api.blockSenders([sub.email])
            toast({
                level: 'success',
                message: res.message || t('Blocked {email}', { email: sub.email }),
                undo: res.undo,
            })
            await load()
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        } finally {
            setBusyEmail(null)
        }
    }

    const handleKeep = async (sub: SubscriptionSummary) => {
        setBusyEmail(sub.email)
        try {
            await api.acceptSenders([sub.email])
            toast({ level: 'success', message: t('Kept {sender}', { sender: sub.name || sub.email }) })
            await load()
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        } finally {
            setBusyEmail(null)
        }
    }

    return (
        <div className="flex h-full min-w-0 flex-1 flex-col bg-bg">
            <div className="titlebar-drag flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface px-5 max-md:px-3">
                <DrawerButton />
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Newspaper size={16} />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold leading-tight text-fg">{t('Subscriptions')}</div>
                    <div className="truncate text-[12px] text-muted">
                        {tp(stats.activeCount, '{n} active mailing list', '{n} active mailing lists')}
                        {stats.totalUnread > 0 && ` · ${tp(stats.totalUnread, '{n} unread', '{n} unread')}`}
                        {stats.neverRead > 0 && ` · ${t('{n} never opened', { n: stats.neverRead })}`}
                    </div>
                </div>
                {accounts.length > 1 && (
                    <select
                        value={accountId ?? ''}
                        onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : null)}
                        className="h-8 rounded-lg border border-line bg-surface-2 px-2.5 text-[12.5px] text-fg outline-none focus:border-accent"
                    >
                        <option value="">{t('All accounts')}</option>
                        {accounts.map((a) => (
                            <option key={a.id} value={a.id}>{a.label?.trim() || a.email}</option>
                        ))}
                    </select>
                )}
                <IconButton title={t('Refresh')} onClick={() => void load()}>
                    {loading ? <Spinner /> : <RefreshCw size={15} />}
                </IconButton>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface/60 px-5 py-2.5 max-md:px-3">
                <div className="relative min-w-[200px] flex-1 max-w-[340px]">
                    <Search size={14} className="pointer-events-none absolute left-2.5 top-2 text-muted" />
                    <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={t('Filter subscriptions…')}
                        className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-7 text-[13px] text-fg outline-none placeholder:text-faint focus:border-accent"
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => setQuery('')}
                            className="absolute right-2 top-2 text-muted hover:text-fg"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>

                <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface-2/80 p-0.5">
                    {([
                        ['active', t('Active')],
                        ['unread', t('Unread')],
                        ['unsubscribed', t('Unsubscribed')],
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

                <div className="ml-auto flex items-center gap-1.5 text-[12px] text-muted">
                    <span>{t('Sort:')}</span>
                    <select
                        value={sort}
                        onChange={(e) => setSort(e.target.value as SortKey)}
                        className="h-8 rounded-lg border border-line bg-surface px-2.5 text-[12.5px] text-fg outline-none focus:border-accent"
                    >
                        <option value="volume">{t('Most emails')}</option>
                        <option value="unread">{t('Most unread')}</option>
                        <option value="read_rate">{t('Lowest read rate')}</option>
                        <option value="recent">{t('Most recent')}</option>
                    </select>
                </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 max-md:px-3">
                <div className="mx-auto flex max-w-[960px] flex-col gap-2.5">
                    {loading && list.length === 0 ? (
                        <div className="flex items-center justify-center py-16 text-muted">
                            <Spinner />
                        </div>
                    ) : filtered.length === 0 ? (
                        <Empty
                            icon={<MailCheck size={40} className="text-faint" />}
                            title={t('No subscriptions found')}
                            hint={query ? t('Try a different filter or search term.') : t('Newsletters and mailing lists will appear here automatically.')}
                        />
                    ) : (
                        filtered.map((sub) => {
                            const busy = busyEmail === sub.email
                            const readTone =
                                sub.read_rate === 0
                                    ? 'bg-warning/15 text-warning'
                                    : sub.read_rate >= 60
                                        ? 'bg-success/15 text-success'
                                        : 'bg-surface-2 text-muted'
                            return (
                                <div
                                    key={sub.email}
                                    className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 transition-colors hover:border-accent/40"
                                >
                                    <Avatar addr={{ name: sub.name || undefined, email: sub.email }} size={38} />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="truncate text-[14px] font-semibold text-fg">
                                                {sub.name || sub.email}
                                            </span>
                                            {sub.can_one_click && !sub.unsubscribed && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
                                                    <Sparkles size={10} /> {t('1-click')}
                                                </span>
                                            )}
                                            {sub.unsubscribed && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
                                                    <Check size={10} /> {t('Unsubscribed')}
                                                </span>
                                            )}
                                            {sub.status === 'blocked' && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-danger/15 px-2 py-0.5 text-[11px] font-medium text-danger">
                                                    <Ban size={10} /> {t('Blocked')}
                                                </span>
                                            )}
                                        </div>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] text-muted">
                                            <span className="truncate">{sub.email}</span>
                                            <span>·</span>
                                            <span>{tp(sub.total, '{n} message', '{n} messages')}</span>
                                            {sub.unread > 0 && (
                                                <>
                                                    <span>·</span>
                                                    <span className="font-medium text-accent">{tp(sub.unread, '{n} unread', '{n} unread')}</span>
                                                </>
                                            )}
                                            <span>·</span>
                                            <span>{listDate(sub.last_date)}</span>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <span
                                            className={cx('rounded-full px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums', readTone)}
                                            title={t('Percentage of messages from this sender that you have read')}
                                        >
                                            {t('{n}% read', { n: sub.read_rate })}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <IconButton
                                            size="sm"
                                            title={t('View all messages')}
                                            onClick={() => setMailbox({ kind: 'search', query: `from:${sub.email}` })}
                                        >
                                            <ExternalLink size={14} />
                                        </IconButton>
                                        <IconButton
                                            size="sm"
                                            title={t('Archive all in inbox')}
                                            disabled={busy}
                                            onClick={() => void handleArchiveAll(sub)}
                                        >
                                            <Archive size={14} />
                                        </IconButton>
                                        {sub.status !== 'accepted' && !sub.unsubscribed && (
                                            <IconButton
                                                size="sm"
                                                title={t('Keep subscription')}
                                                disabled={busy}
                                                onClick={() => void handleKeep(sub)}
                                            >
                                                <ShieldCheck size={14} />
                                            </IconButton>
                                        )}
                                        {sub.status !== 'blocked' && (
                                            <IconButton
                                                size="sm"
                                                danger
                                                title={t('Block sender')}
                                                disabled={busy}
                                                onClick={() => void handleBlock(sub)}
                                            >
                                                <Ban size={14} />
                                            </IconButton>
                                        )}
                                        {sub.has_unsubscribe && !sub.unsubscribed && (
                                            <Button
                                                size="sm"
                                                variant="soft"
                                                disabled={busy}
                                                onClick={() => void handleUnsubscribe(sub, true)}
                                                title={t('Unsubscribe and archive all inbox messages from this sender')}
                                            >
                                                {busy ? <Spinner className="h-3.5 w-3.5" /> : <Mail size={13} />}
                                                <span>{t('Unsubscribe')}</span>
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            )
                        })
                    )}
                </div>
            </div>
        </div>
    )
}
