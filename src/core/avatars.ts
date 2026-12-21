// Sender brand logos: BIMI (DNS TXT) + high-res domain favicons, cached locally on disk.
// Personal / freemailer domains are skipped so they keep clean initials avatars.
import dns from 'node:dns/promises'
import fs from 'node:fs'
import path from 'node:path'
import { avatarsDir } from './paths'

const HIT_TTL_MS = 30 * 24 * 60 * 60 * 1000 // 30 days
const MISS_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days
const FETCH_TIMEOUT_MS = 5000

const FREEMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com',
  'outlook.com', 'outlook.de', 'outlook.pl', 'hotmail.com', 'hotmail.de', 'live.com', 'live.de', 'msn.com',
  'yahoo.com', 'yahoo.de', 'yahoo.co.uk', 'ymail.com',
  'icloud.com', 'me.com', 'mac.com',
  'aol.com', 'aol.de',
  'gmx.de', 'gmx.net', 'gmx.com', 'gmx.at', 'gmx.ch', 'web.de', 't-online.de', 'freenet.de', 'arcor.de', 'vodafonemail.de',
  'posteo.de', 'posteo.net', 'mailbox.org', 'tutanota.com', 'tuta.com', 'tuta.io',
  'proton.me', 'protonmail.com', 'pm.me', 'fastmail.com', 'fastmail.fm', 'zoho.com', 'zohomail.eu', 'mail.com',
  'wp.pl', 'o2.pl', 'tlen.pl', 'onet.pl', 'op.pl', 'vp.pl', 'interia.pl', 'interia.eu', 'gazeta.pl',
  'yandex.com', 'yandex.ru', 'mail.ru',
  'localhost', 'test.local', 'example.com', 'example.org', 'example.net',
])

const TWO_PART_TLDS = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'com.au', 'net.au', 'co.nz', 'co.jp', 'com.br', 'com.mx', 'co.za', 'co.in', 'com.pl',
])

export interface LogoResult {
  data: Buffer
  contentType: string
}

const inflight = new Map<string, Promise<LogoResult | null>>()

/** Extract a clean brand domain from an email address (or return null for freemailers / invalid). */
export function extractBrandDomain(emailOrDomain: string): string | null {
  const raw = emailOrDomain.trim().toLowerCase()
  const host = (raw.includes('@') ? raw.split('@').pop() : raw)?.replace(/[^a-z0-9.-]/g, '') || ''
  if (!host || !host.includes('.') || host.startsWith('.') || host.endsWith('.')) return null
  const parts = host.split('.').filter(Boolean)
  if (parts.length < 2) return null
  const lastTwo = parts.slice(-2).join('.')
  const root = TWO_PART_TLDS.has(lastTwo) && parts.length >= 3 ? parts.slice(-3).join('.') : lastTwo
  if (FREEMAIL_DOMAINS.has(host) || FREEMAIL_DOMAINS.has(root)) return null
  return root
}

function cachePaths(domain: string): { data: string; type: string; miss: string } {
  const safe = domain.replace(/[^a-z0-9.-]/g, '_')
  const dir = avatarsDir()
  return {
    data: path.join(dir, `${safe}.bin`),
    type: path.join(dir, `${safe}.type`),
    miss: path.join(dir, `${safe}.miss`),
  }
}

function readCache(domain: string): LogoResult | 'miss' | null {
  const p = cachePaths(domain)
  try {
    if (fs.existsSync(p.data) && fs.existsSync(p.type)) {
      const st = fs.statSync(p.data)
      if (Date.now() - st.mtimeMs < HIT_TTL_MS) {
        return { data: fs.readFileSync(p.data), contentType: fs.readFileSync(p.type, 'utf8').trim() || 'image/png' }
      }
    }
    if (fs.existsSync(p.miss)) {
      const st = fs.statSync(p.miss)
      if (Date.now() - st.mtimeMs < MISS_TTL_MS) return 'miss'
    }
  } catch {
    /* ignore cache read errors */
  }
  return null
}

function writeCache(domain: string, logo: LogoResult | null): void {
  const p = cachePaths(domain)
  try {
    if (logo) {
      fs.writeFileSync(p.data, logo.data)
      fs.writeFileSync(p.type, logo.contentType)
      fs.rmSync(p.miss, { force: true })
    } else {
      fs.writeFileSync(p.miss, '')
      fs.rmSync(p.data, { force: true })
      fs.rmSync(p.type, { force: true })
    }
  } catch {
    /* ignore cache write errors */
  }
}

/** Reject tiny generic 16x16 fallback icons (e.g. Google S2 default globe). */
function isAcceptableImage(buf: Buffer, contentType: string): boolean {
  if (buf.length < 100 || buf.length > 512 * 1024) return false
  const ct = contentType.toLowerCase()
  if (ct.includes('svg')) return buf.toString('utf8', 0, 256).includes('<svg')
  // PNG magic + IHDR width/height check
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const w = buf.readUInt32BE(16)
    const h = buf.readUInt32BE(20)
    return w >= 24 && h >= 24
  }
  // ICO / JPEG / WebP
  return ct.startsWith('image/')
}

async function fetchImage(url: string): Promise<LogoResult | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'User-Agent': 'OctopusMail/1.0' },
    })
    if (!res.ok) return null
    const ct = (res.headers.get('content-type') || '').split(';')[0].trim()
    if (!ct.startsWith('image/')) return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (!isAcceptableImage(buf, ct)) return null
    return { data: buf, contentType: ct }
  } catch {
    return null
  }
}

async function fetchBimiLogo(domain: string): Promise<LogoResult | null> {
  try {
    const records = await Promise.race([
      dns.resolveTxt(`default._bimi.${domain}`),
      new Promise<never>((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000)),
    ])
    const flat = records.map((r) => r.join('')).find((r) => /v=BIMI1/i.test(r))
    const m = flat?.match(/\bl=(https:\/\/[^;\s]+)/i)
    if (!m?.[1]) return null
    return await fetchImage(m[1])
  } catch {
    return null
  }
}

async function fetchLogo(domain: string): Promise<LogoResult | null> {
  const bimi = await fetchBimiLogo(domain)
  if (bimi) return bimi

  const candidates = [
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
    `https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`,
    `https://${domain}/apple-touch-icon.png`,
  ]
  for (const url of candidates) {
    const img = await fetchImage(url)
    if (img) return img
  }
  return null
}

/** Resolve and cache a brand logo for an email address or domain. */
export async function resolveSenderLogo(emailOrDomain: string): Promise<LogoResult | null> {
  const domain = extractBrandDomain(emailOrDomain)
  if (!domain) return null
  const cached = readCache(domain)
  if (cached === 'miss') return null
  if (cached) return cached

  let pending = inflight.get(domain)
  if (!pending) {
    pending = fetchLogo(domain)
      .then((res) => {
        writeCache(domain, res)
        return res
      })
      .finally(() => inflight.delete(domain))
    inflight.set(domain, pending)
  }
  return pending
}
