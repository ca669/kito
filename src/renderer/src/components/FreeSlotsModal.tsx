import { CalendarClock, Check } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { dateLocale, t } from '../../../shared/i18n'
import { formatSlotProposals, type TimeSlot } from '../../../shared/slot-proposals'
import { api, errorText } from '../lib/api'
import { hhmm } from '../lib/format'
import { useStore } from '../lib/store'
import { Button, cx, Modal, Select, Spinner, Toggle } from './ui'

const DAY_MS = 86400_000

function startOfDay(ts: number): number {
    const d = new Date(ts)
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

export default function FreeSlotsModal({
    open,
    onClose,
    onInsert,
}: {
    open: boolean
    onClose: () => void
    onInsert: (html: string) => void
}) {
    const toast = useStore((s) => s.toast)
    const [duration, setDuration] = useState<'30' | '45' | '60' | '90'>('30')
    const [daysAhead, setDaysAhead] = useState<'7' | '14'>('7')
    const [includeIntro, setIncludeIntro] = useState(true)
    const [slots, setSlots] = useState<TimeSlot[]>([])
    const [selected, setSelected] = useState<Map<string, TimeSlot>>(() => new Map())
    const [loading, setLoading] = useState(false)

    const load = useCallback(async () => {
        setLoading(true)
        try {
            const now = Date.now()
            const list = await api.availability({
                from: now,
                to: now + Number(daysAhead) * DAY_MS,
                durationMin: Number(duration),
                limit: 200,
            })
            setSlots(list)
            setSelected(new Map())
        } catch (e) {
            setSlots([])
            toast({ level: 'error', message: errorText(e) })
        }
        setLoading(false)
    }, [duration, daysAhead, toast])

    useEffect(() => {
        if (!open) {
            return
        }
        void load()
    }, [open, load])

    const byDay = useMemo(() => {
        const groups = new Map<number, TimeSlot[]>()
        for (const s of slots) {
            const d = startOfDay(s.start)
            const list = groups.get(d)
            if (list) {
                list.push(s)
            } else {
                groups.set(d, [s])
            }
        }
        return [...groups.entries()]
    }, [slots])

    if (!open) {
        return null
    }

    const dayLabel = (dayMs: number) =>
        new Intl.DateTimeFormat(dateLocale(), {
            weekday: 'long',
            day: 'numeric',
            month: 'short',
        }).format(dayMs)

    const toggleSlot = (s: TimeSlot) => {
        const key = `${s.start}-${s.end}`
        setSelected((prev) => {
            const next = new Map(prev)
            if (next.has(key)) {
                next.delete(key)
            } else {
                next.set(key, s)
            }
            return next
        })
    }

    const handleInsert = () => {
        const chosen = [...selected.values()]
        if (!chosen.length) {
            return
        }
        const { html } = formatSlotProposals(chosen, {
            locale: dateLocale(),
            intro: includeIntro ? t('Here are a few times that work for me:') : null,
        })
        onInsert(html)
        onClose()
    }

    return (
        <Modal
            open
            onClose={onClose}
            width={520}
            title={
                <span className="flex items-center gap-2">
                    <CalendarClock size={16} className="text-accent" />
                    <span>{t('Insert free time slots')}</span>
                </span>
            }
            footer={
                <>
                    <Toggle
                        checked={includeIntro}
                        onChange={setIncludeIntro}
                        label={t('Include intro line')}
                    />
                    <span className="flex-1" />
                    <Button variant="ghost" onClick={onClose}>
                        {t('Cancel')}
                    </Button>
                    <Button variant="primary" disabled={selected.size === 0} onClick={handleInsert}>
                        {selected.size > 0
                            ? t('Insert {n} slot(s)', { n: selected.size })
                            : t('Insert')}
                    </Button>
                </>
            }
        >
            <div className="px-5 py-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                    <Select
                        value={duration}
                        onChange={setDuration}
                        className="w-36"
                        options={[
                            { value: '30', label: t('30 min') },
                            { value: '45', label: t('45 min') },
                            { value: '60', label: t('1 hour') },
                            { value: '90', label: t('1.5 hours') },
                        ]}
                    />
                    <Select
                        value={daysAhead}
                        onChange={setDaysAhead}
                        className="w-44"
                        options={[
                            { value: '7', label: t('Next 7 days') },
                            { value: '14', label: t('Next 14 days') },
                        ]}
                    />
                    <span className="ml-auto text-[12px] text-muted">
                        {t('Click slots to select')}
                    </span>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center gap-2 py-10 text-[13px] text-muted">
                        <Spinner className="h-4 w-4" />
                        {t('Checking calendar availability…')}
                    </div>
                ) : byDay.length === 0 ? (
                    <div className="rounded-xl border border-line bg-surface-2/50 px-4 py-6 text-center text-[13px] text-muted">
                        {t('No free slots found during working hours (9:00–17:00).')}
                    </div>
                ) : (
                    <div className="max-h-[340px] space-y-3 overflow-y-auto pr-1">
                        {byDay.map(([dayMs, list]) => (
                            <div key={dayMs} className="rounded-xl border border-line bg-surface-2/40 p-3">
                                <div className="mb-2 text-[12.5px] font-semibold text-fg">
                                    {dayLabel(dayMs)}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {list.map((s) => {
                                        const key = `${s.start}-${s.end}`
                                        const active = selected.has(key)
                                        return (
                                            <button
                                                key={key}
                                                type="button"
                                                onClick={() => toggleSlot(s)}
                                                className={cx(
                                                    'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-medium tabular-nums transition-colors',
                                                    active
                                                        ? 'border-accent bg-accent text-accent-fg shadow-xs'
                                                        : 'border-line bg-surface text-fg hover:border-accent/60 hover:bg-hover',
                                                )}
                                            >
                                                {active && <Check size={12} strokeWidth={3} />}
                                                <span>
                                                    {hhmm(new Date(s.start))}–{hhmm(new Date(s.end))}
                                                </span>
                                            </button>
                                        )
                                    })}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </Modal>
    )
}
