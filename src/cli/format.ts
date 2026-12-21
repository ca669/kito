import type { Address } from '../shared/types'
import { t } from '../shared/i18n'
import { getSettings } from '../core/settings'

/** Local wall-clock time with an explicit UTC offset, e.g. "2026-10-13 10:30 +02:00".
 *  Deliberately locale-independent (ISO-like, parsed by agents and by isoLocal below), so not dateLocale(). */
export function fmtTime(ts: number | null | undefined): string {
  if (!ts) return '-'
  const tz = getSettings().timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone
  const d = new Date(ts)
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(d)
  const off = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'longOffset' })
    .formatToParts(d)
    .find((p) => p.type === 'timeZoneName')?.value.replace('GMT', '') || '+00:00'
  return `${parts} ${off || '+00:00'}`
}

export function isoLocal(ts: number | null | undefined): string | null {
  if (!ts) return null
  const s = fmtTime(ts)
  const [date, time, off] = s.split(' ')
  return `${date}T${time}:00${off}`
}

export function addr(a: Address | null | undefined): string {
  if (!a) return ''
  return a.name ? `${a.name} <${a.email}>` : a.email
}

export function addrs(list: Address[] | null | undefined): string {
  return (list || []).map(addr).join(', ')
}

export function trunc(s: string | null | undefined, n: number): string {
  const t = (s || '').replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n - 1) + '…' : t
}

export function table(rows: Record<string, unknown>[], cols: { key: string; label: string; width?: number }[]): string {
  if (!rows.length) return t('(none)')
  const widths = cols.map((c) => Math.min(c.width ?? 60, Math.max(c.label.length, ...rows.map((r) => String(r[c.key] ?? '').length))))
  const pad = (s: string, w: number) => (s.length > w ? s.slice(0, w - 1) + '…' : s.padEnd(w))
  const head = cols.map((c, i) => pad(c.label, widths[i])).join('  ')
  const sep = widths.map((w) => '-'.repeat(w)).join('  ')
  const body = rows.map((r) => cols.map((c, i) => pad(String(r[c.key] ?? ''), widths[i])).join('  '))
  return [head, sep, ...body].join('\n')
}

function toonScalar(v: unknown): string {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'boolean' || typeof v === 'number') return String(v)
  const s = String(v)
  if (!s) return '""'
  if (/[\n\r,"':]/.test(s) || /^\s|\s$/.test(s)) return JSON.stringify(s)
  return s
}

function isPlainObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

/** Compact Token-Oriented Object Notation (TOON) for agent-friendly CLI output. */
export function toToon(value: unknown, indent = 0): string {
  const pad = ' '.repeat(indent)
  if (value === null || value === undefined || typeof value !== 'object') return `${pad}${toonScalar(value)}`
  if (Array.isArray(value)) {
    if (!value.length) return `${pad}[]`
    if (value.every((x) => isPlainObj(x))) {
      const keys = Object.keys(value[0])
      const uniform = keys.length > 0 && value.every((x) => {
        const k = Object.keys(x)
        return k.length === keys.length && k.every((key, idx) => key === keys[idx] && (x[key] === null || typeof x[key] !== 'object'))
      })
      if (uniform) {
        const head = `${pad}[${value.length}]{${keys.join(',')}}:`
        const rows = value.map((row) => `${pad}  ${keys.map((k) => toonScalar(row[k])).join(',')}`)
        return [head, ...rows].join('\n')
      }
    }
    if (value.every((x) => x === null || typeof x !== 'object')) {
      return `${pad}[${value.length}]: ${value.map(toonScalar).join(',')}`
    }
    return value.map((item) => {
      if (isPlainObj(item)) {
        const lines = toToon(item, indent + 2).split('\n')
        return `${pad}- ${lines[0].trimStart()}\n${lines.slice(1).join('\n')}`.trimEnd()
      }
      return `${pad}- ${toonScalar(item)}`
    }).join('\n')
  }
  const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined)
  if (!entries.length) return `${pad}{}`
  const out: string[] = []
  for (const [k, v] of entries) {
    if (v === null || typeof v !== 'object') {
      out.push(`${pad}${k}: ${toonScalar(v)}`)
    } else if (Array.isArray(v)) {
      if (!v.length) out.push(`${pad}${k}: []`)
      else if (v.every((x) => isPlainObj(x))) {
        const keys = Object.keys(v[0])
        const uniform = keys.length > 0 && v.every((x) => {
          const ks = Object.keys(x)
          return ks.length === keys.length && ks.every((key, idx) => key === keys[idx] && (x[key] === null || typeof x[key] !== 'object'))
        })
        if (uniform) {
          out.push(`${pad}${k}[${v.length}]{${keys.join(',')}}:`)
          for (const row of v) out.push(`${pad}  ${keys.map((key) => toonScalar(row[key])).join(',')}`)
        } else {
          out.push(`${pad}${k}[${v.length}]:`)
          out.push(toToon(v, indent + 2))
        }
      } else if (v.every((x) => x === null || typeof x !== 'object')) {
        out.push(`${pad}${k}[${v.length}]: ${v.map(toonScalar).join(',')}`)
      } else {
        out.push(`${pad}${k}[${v.length}]:`)
        out.push(toToon(v, indent + 2))
      }
    } else {
      out.push(`${pad}${k}:`)
      out.push(toToon(v, indent + 2))
    }
  }
  return out.join('\n')
}
