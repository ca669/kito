export interface UpdateCheckResult {
  current: string
  latest: string
  hasUpdate: boolean
  url: string
  downloadUrl: string | null
  publishedAt: string | null
  notes: string | null
}

const RELEASE_API = 'https://api.github.com/repos/ca669/kito/releases/latest'
const RELEASES_URL = 'https://github.com/ca669/kito/releases/latest'

function parseSemver(raw: string): [number, number, number] | null {
  const clean = raw.trim().replace(/^v/i, '').split('-')[0]
  const parts = clean.split('.').map((n) => Number.parseInt(n, 10))
  if (parts.length < 2 || parts.some((n) => Number.isNaN(n))) {
    return null
  }
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0]
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = parseSemver(latest)
  const b = parseSemver(current)
  if (!a || !b) {
    return false
  }
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) {
      return a[i] > b[i]
    }
  }
  return false
}

interface GithubAsset {
  name?: string
  browser_download_url?: string
}

function pickDownloadUrl(assets: GithubAsset[], platform?: string, arch?: string): string | null {
  if (!assets.length || !platform) {
    return null
  }
  const byExt = (ext: string) => assets.filter((a) => (a.name || '').toLowerCase().endsWith(ext) && a.browser_download_url)
  if (platform === 'darwin') {
    const dmgs = byExt('.dmg')
    const archHint = arch === 'arm64' ? 'arm64' : arch === 'x64' ? 'x64' : ''
    const match = (archHint && dmgs.find((a) => (a.name || '').toLowerCase().includes(archHint))) || dmgs[0]
    return match?.browser_download_url ?? null
  }
  if (platform === 'win32') {
    const exes = byExt('.exe')
    return exes[0]?.browser_download_url ?? null
  }
  if (platform === 'linux') {
    const appImage = byExt('.appimage')[0]
    const deb = byExt('.deb')[0]
    return (appImage || deb)?.browser_download_url ?? null
  }
  return null
}

export async function fetchLatestRelease(
  currentVersion: string,
  platform?: string,
  arch?: string,
  headers?: Record<string, string>,
): Promise<UpdateCheckResult> {
  const ctrl = new AbortController()
  const timeout = setTimeout(() => ctrl.abort(), 8000)
  try {
    const res = await fetch(RELEASE_API, {
      signal: ctrl.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        ...headers,
      },
    })
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`)
    }
    const data = (await res.json()) as {
      tag_name?: string
      html_url?: string
      published_at?: string
      body?: string
      assets?: GithubAsset[]
    }
    const latest = (data.tag_name || '').trim().replace(/^v/i, '')
    if (!latest) {
      throw new Error('Missing release version')
    }
    const url = data.html_url || RELEASES_URL
    const downloadUrl = pickDownloadUrl(Array.isArray(data.assets) ? data.assets : [], platform, arch)
    return {
      current: currentVersion,
      latest,
      hasUpdate: isNewerVersion(latest, currentVersion),
      url,
      downloadUrl,
      publishedAt: data.published_at || null,
      notes: data.body ? data.body.trim().slice(0, 600) : null,
    }
  } finally {
    clearTimeout(timeout)
  }
}
