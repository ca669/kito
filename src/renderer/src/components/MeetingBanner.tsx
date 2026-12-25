import { ChevronRight, Video, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { t } from '../../../shared/i18n'
import { type OpenTalkConfig, resolveOpenTalkJoinUrl } from '../../../shared/opentalk'
import type { CoreEvent } from '../../../shared/types'
import { api } from '../lib/api'
import { useStore } from '../lib/store'
import { Button, cx } from './ui'

type Occ = Awaited<ReturnType<typeof api.listEvents>>[number]

const LEAD_MS = 15 * 60_000
const HIDDEN_KEY = 'octo.cal.hidden'

function hiddenCalendarIds(): Set<number> {
  try {
    const raw = localStorage.getItem(HIDDEN_KEY)
    if (!raw) {
      return new Set()
    }
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) {
      return new Set()
    }
    return new Set(parsed.filter((v): v is number => typeof v === 'number'))
  } catch {
    return new Set()
  }
}

function hhmm(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function MeetingBanner() {
  const setView = useStore((s) => s.setView)
  const [events, setEvents] = useState<Occ[]>([])
  const [now, setNow] = useState(() => Date.now())
  const [dismissed, setDismissed] = useState<Set<string>>(() => new Set())
  const [index, setIndex] = useState(0)
  const [openTalk, setOpenTalk] = useState<OpenTalkConfig>({ guestUrl: '', hostUrl: '', prompted: false })

  const load = useCallback(async () => {
    const ts = Date.now()
    try {
      const [list, ot] = await Promise.all([
        api.listEvents(ts - 4 * 3600_000, ts + LEAD_MS + 60_000),
        api.getOpenTalkConfig().catch(() => null),
      ])
      setEvents(list)
      if (ot) {
        setOpenTalk(ot)
      }
      setNow(ts)
    } catch {
      // ignore background poll failures
    }
  }, [])

  useEffect(() => {
    void load()
    let timer: ReturnType<typeof setTimeout> | null = null
    const off = window.octo.on('core-event', (e: CoreEvent) => {
      if (e.type !== 'calendar-changed') {
        return
      }
      if (timer) {
        clearTimeout(timer)
      }
      timer = setTimeout(() => void load(), 200)
    })
    const poll = setInterval(() => void load(), 30_000)
    return () => {
      off()
      clearInterval(poll)
      if (timer) {
        clearTimeout(timer)
      }
    }
  }, [load])

  const hidden = hiddenCalendarIds()
  const active = events
    .filter((e) => {
      if (e.all_day || e.status === 'CANCELLED' || e.my_status === 'DECLINED') {
        return false
      }
      if (hidden.has(e.calendar_id) || dismissed.has(e.key)) {
        return false
      }
      const inProgress = e.start <= now && e.end > now
      const startingSoon = e.start > now && e.start - now <= LEAD_MS
      return inProgress || startingSoon
    })
    .sort((a, b) => {
      const aConf = a.conference_url ? 1 : 0
      const bConf = b.conference_url ? 1 : 0
      if (aConf !== bConf) {
        return bConf - aConf
      }
      return a.start - b.start
    })

  if (!active.length) {
    return null
  }

  const ev = active[index % active.length]
  const live = ev.start <= now
  const minsLeft = Math.max(0, Math.ceil((ev.start - now) / 60_000))
  const badge = live
    ? t('Live')
    : minsLeft <= 1
      ? t('Starting now')
      : t('In {n} min', { n: minsLeft })

  return (
    <div className="flex h-10 shrink-0 items-center gap-2.5 border-b border-line bg-accent-soft/65 px-3.5 text-[12.5px]">
      <span
        className={cx(
          'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
          live ? 'bg-success/15 text-success' : 'bg-accent/15 text-accent',
        )}
      >
        <span className={cx('h-1.5 w-1.5 rounded-full', live ? 'animate-pulse bg-success' : 'bg-accent')} />
        {badge}
      </span>
      <button
        type="button"
        onClick={() => setView('calendar')}
        className="flex min-w-0 flex-1 items-center gap-2 text-left hover:opacity-80"
        title={t('Open in calendar')}
      >
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: ev.color || 'var(--accent)' }} />
        <span className="truncate font-semibold text-fg">{ev.summary || t('(no title)')}</span>
        <span className="shrink-0 tabular-nums text-muted">
          {hhmm(ev.start)}–{hhmm(ev.end)}
        </span>
        {!ev.conference_url && ev.location && (
          <span className="hidden truncate text-muted sm:inline">· {ev.location}</span>
        )}
      </button>
      {active.length > 1 && (
        <button
          type="button"
          onClick={() => setIndex((i) => (i + 1) % active.length)}
          className="inline-flex shrink-0 items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-muted hover:bg-hover hover:text-fg"
          title={t('Next upcoming meeting')}
        >
          {(index % active.length) + 1}/{active.length}
          <ChevronRight size={12} />
        </button>
      )}
      {ev.conference_url && (() => {
        const join = resolveOpenTalkJoinUrl(ev.conference_url, openTalk.guestUrl, openTalk.hostUrl)
        return (
          <Button
            size="sm"
            variant="primary"
            className="h-7 shrink-0 px-2.5 text-[12px]"
            onClick={() => void window.octo.openExternal(join.url)}
          >
            <Video size={13} />
            {join.isHost ? t('Join as host') : t('Join meeting')}
          </Button>
        )
      })()}
      <button
        type="button"
        onClick={() => setDismissed((prev) => new Set(prev).add(ev.key))}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-fg"
        title={t('Dismiss')}
        aria-label={t('Dismiss')}
      >
        <X size={14} />
      </button>
    </div>
  )
}
