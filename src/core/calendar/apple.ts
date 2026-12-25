// Native macOS Apple Calendar (Calendar.app) reader and one-click importer via osascript (JXA).
// Read-only access to Calendar.app; imported events are written into a Kito calendar (new local
// calendar or an existing writable calendar). Never touches real profiles during tests.
import { execFile } from 'node:child_process'
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { t } from '../../shared/i18n'
import { get, run } from '../db'
import { record } from '../history'
import { buildEventIcs } from './ical'
import { userTimeZone, writeResource } from './mutations'
import { addCalendarSource } from './sources'
import { type CalRow, type EventRow, getCalendarRow, getSource, isWritable, notifyChanged } from './store'

const execFileAsync = promisify(execFile)

export interface AppleCalendarInfo {
    name: string
    writable: boolean
    description: string
}

export interface AppleCalendarEventRaw {
    uid?: string | null
    summary?: string | null
    description?: string | null
    location?: string | null
    url?: string | null
    startMs: number
    endMs: number
    allDay: boolean
}

export interface AppleCalendarImportResult {
    calendarId: number
    calendarName: string
    imported: number
    skipped: number
}

export function isAppleCalendarAvailable(): boolean {
    return process.platform === 'darwin'
}

function friendlyOsascriptError(err: unknown): Error {
    const msg = (err as { stderr?: string; message?: string })?.stderr || (err as Error)?.message || String(err)
    if (/not authorized|not permitted|-1743|apple events/i.test(msg)) {
        return new Error(
            t('Permission to access Apple Calendar was denied. Allow Kito under macOS System Settings → Privacy & Security → Automation.'),
        )
    }
    if (/timed out|ETIMEDOUT/i.test(msg)) {
        return new Error(t('Apple Calendar took too long to respond. Open Calendar.app once and try again.'))
    }
    return new Error(t('Could not read Apple Calendar: {error}', { error: msg.trim().slice(0, 200) }))
}

/** List all calendars currently configured in macOS Calendar.app (iCloud, local, Exchange, etc.). */
export async function listAppleCalendars(): Promise<AppleCalendarInfo[]> {
    if (!isAppleCalendarAvailable()) {
        throw new Error(t('Apple Calendar import is only available on macOS.'))
    }
    const script = [
        'const calApp = Application("Calendar");',
        'const list = [];',
        'for (const c of calApp.calendars()) {',
        '  try {',
        '    list.push({',
        '      name: String(c.name() || ""),',
        '      writable: Boolean(c.writable()),',
        '      description: String(c.description() || ""),',
        '    });',
        '  } catch (e) {}',
        '}',
        'JSON.stringify(list);',
    ].join('\n')
    try {
        const { stdout } = await execFileAsync('osascript', ['-l', 'JavaScript', '-e', script], {
            timeout: 20_000,
            maxBuffer: 8 * 1024 * 1024,
        })
        const parsed = JSON.parse(stdout.trim() || '[]') as AppleCalendarInfo[]
        return parsed.filter((c) => c.name)
    } catch (e) {
        throw friendlyOsascriptError(e)
    }
}

/** Read events from a single Apple Calendar within [fromMs, toMs] (or all events if null). */
export async function readAppleCalendarEvents(
    calendarName: string,
    opts: { fromMs?: number | null; toMs?: number | null } = {},
): Promise<AppleCalendarEventRaw[]> {
    if (!isAppleCalendarAvailable()) {
        throw new Error(t('Apple Calendar import is only available on macOS.'))
    }
    const name = calendarName.trim()
    if (!name) {
        throw new Error(t('Choose an Apple Calendar to import.'))
    }
    const fromArg = opts.fromMs != null && Number.isFinite(opts.fromMs) ? String(opts.fromMs) : ''
    const toArg = opts.toMs != null && Number.isFinite(opts.toMs) ? String(opts.toMs) : ''
    const script = [
        'function run(argv) {',
        '  const targetName = argv[0];',
        '  const fromMs = argv[1] ? Number(argv[1]) : null;',
        '  const toMs = argv[2] ? Number(argv[2]) : null;',
        '  const calApp = Application("Calendar");',
        '  const cals = calApp.calendars.whose({ name: targetName })();',
        '  if (!cals.length) {',
        '    throw new Error("Calendar not found: " + targetName);',
        '  }',
        '  const cal = cals[0];',
        '  const events = cal.events();',
        '  const out = [];',
        '  for (let i = 0; i < events.length; i++) {',
        '    try {',
        '      const ev = events[i];',
        '      const sd = ev.startDate();',
        '      if (!sd) continue;',
        '      const startMs = sd.getTime();',
        '      const ed = ev.endDate();',
        '      const endMs = ed ? ed.getTime() : startMs + 3600000;',
        '      if (fromMs !== null && endMs < fromMs) continue;',
        '      if (toMs !== null && startMs > toMs) continue;',
        '      let uid = "";',
        '      try { uid = String(ev.uid() || ""); } catch (e) {}',
        '      let summary = "";',
        '      try { summary = String(ev.summary() || ""); } catch (e) {}',
        '      let description = "";',
        '      try { const d = ev.description(); description = d ? String(d) : ""; } catch (e) {}',
        '      let location = "";',
        '      try { const l = ev.location(); location = l ? String(l) : ""; } catch (e) {}',
        '      let url = "";',
        '      try { const u = ev.url(); url = u ? String(u) : ""; } catch (e) {}',
        '      let allDay = false;',
        '      try { allDay = Boolean(ev.alldayEvent()); } catch (e) {}',
        '      out.push({ uid, summary, description, location, url, startMs, endMs, allDay });',
        '    } catch (e) {}',
        '  }',
        '  return JSON.stringify(out);',
        '}',
    ].join('\n')
    try {
        const { stdout } = await execFileAsync(
            'osascript',
            ['-l', 'JavaScript', '-e', script, '--', name, fromArg, toArg],
            { timeout: 45_000, maxBuffer: 32 * 1024 * 1024 },
        )
        const parsed = JSON.parse(stdout.trim() || '[]') as AppleCalendarEventRaw[]
        return parsed.filter((ev) => Number.isFinite(ev.startMs))
    } catch (e) {
        throw friendlyOsascriptError(e)
    }
}

/**
 * Pure helper: import an array of normalized Apple Calendar events into a writable Kito calendar.
 * Exported separately so unit tests can exercise the full import path without invoking Calendar.app.
 */
export async function importRawAppleEvents(
    calendarId: number,
    events: AppleCalendarEventRaw[],
    actor = 'ui',
): Promise<AppleCalendarImportResult> {
    const cal = getCalendarRow(calendarId) as CalRow | undefined
    if (!cal) {
        throw new Error(t('Calendar does not exist.'))
    }
    const src = getSource(cal.source_id)
    if (!src || !isWritable(cal, src)) {
        throw new Error(t('This calendar is read-only.'))
    }
    const tz = userTimeZone()
    let imported = 0
    let skipped = 0
    for (const ev of events) {
        if (!Number.isFinite(ev.startMs)) {
            skipped++
            continue
        }
        const uid = (ev.uid || '').trim() || `${crypto.randomUUID()}@kito.mail`
        const endMs = Number.isFinite(ev.endMs) && ev.endMs >= ev.startMs
            ? ev.endMs
            : ev.startMs + (ev.allDay ? 86400_000 : 3600_000)
        const url = (ev.url || '').trim()
        const conferenceUrl = /^https?:\/\//i.test(url) ? url : null
        const ics = buildEventIcs({
            uid,
            summary: (ev.summary || '').trim() || t('New event'),
            description: (ev.description || '').trim() || null,
            location: (ev.location || '').trim() || null,
            start: ev.startMs,
            end: endMs,
            all_day: Boolean(ev.allDay),
            tz,
            conference_url: conferenceUrl,
            alarmMinutes: null,
        })
        const existing = get<EventRow>('SELECT * FROM events WHERE calendar_id = ? AND uid = ? LIMIT 1', cal.id, uid) ?? null
        await writeResource(cal, src, uid, ics, existing)
        imported++
    }
    record(actor, 'calendar.import-apple', cal.id, { imported, skipped })
    notifyChanged()
    return { calendarId: cal.id, calendarName: cal.name, imported, skipped }
}

/**
 * Import events from a macOS Apple Calendar into an existing writable Kito calendar,
 * or create a new local Kito calendar with the same name when targetCalendarId is omitted.
 */
export async function importAppleCalendar(
    calendarName: string,
    opts: { targetCalendarId?: number | null; daysBack?: number; daysAhead?: number } = {},
    actor = 'ui',
): Promise<AppleCalendarImportResult> {
    const nowMs = Date.now()
    const daysBack = opts.daysBack ?? 90
    const daysAhead = opts.daysAhead ?? 365
    const fromMs = daysBack > 0 ? nowMs - daysBack * 86400_000 : null
    const toMs = daysAhead > 0 ? nowMs + daysAhead * 86400_000 : null
    const rawEvents = await readAppleCalendarEvents(calendarName, { fromMs, toMs })

    let targetId = opts.targetCalendarId ?? null
    if (!targetId) {
        const sourceId = await addCalendarSource({ kind: 'local', name: calendarName.trim() })
        const created = get<{ id: number }>('SELECT id FROM calendars WHERE source_id = ? LIMIT 1', sourceId)
        if (!created) {
            throw new Error(t('Could not create target calendar.'))
        }
        targetId = created.id
        // Keep calendar display name clean
        run('UPDATE calendars SET name = ? WHERE id = ?', calendarName.trim(), targetId)
    }

    return importRawAppleEvents(targetId, rawEvents, actor)
}
