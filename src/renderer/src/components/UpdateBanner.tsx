import { Download, ExternalLink, Sparkles, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { t } from '../../../shared/i18n'
import type { UpdateCheckResult } from '../../../shared/updates'
import { Button } from './ui'

const LAST_CHECK_KEY = 'kito.update.lastCheck'
const SKIPPED_KEY = 'kito.update.skipped'
const CHECK_INTERVAL_MS = 12 * 3600_000

function readLS(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeLS(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // ignore storage errors
  }
}

export default function UpdateBanner() {
  const [update, setUpdate] = useState<UpdateCheckResult | null>(null)

  useEffect(() => {
    const last = Number(readLS(LAST_CHECK_KEY) || 0)
    if (last && Date.now() - last < CHECK_INTERVAL_MS) {
      return
    }
    let cancelled = false
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = (await window.octo.checkForUpdates()) as UpdateCheckResult
          if (cancelled) {
            return
          }
          writeLS(LAST_CHECK_KEY, String(Date.now()))
          const skipped = readLS(SKIPPED_KEY)
          if (res.hasUpdate && res.latest !== skipped) {
            setUpdate(res)
          }
        } catch {
          // silent on background update check failures (offline, rate limit)
        }
      })()
    }, 4000)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])

  if (!update) {
    return null
  }

  const dismiss = () => {
    writeLS(SKIPPED_KEY, update.latest)
    setUpdate(null)
  }

  return (
    <div className="flex h-10 shrink-0 items-center gap-2.5 border-b border-line bg-surface-2 px-3.5 text-[12.5px]">
      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
        <Sparkles size={11} />
        {t('Update')}
      </span>
      <div className="min-w-0 flex-1 truncate text-fg">
        <span className="font-medium">{t('Kito v{version} is available', { version: update.latest })}</span>
        <span className="ml-2 hidden text-muted sm:inline">
          {t('Current: v{version}', { version: update.current })}
        </span>
      </div>
      <button
        type="button"
        onClick={() => void window.octo.openExternal(update.url)}
        className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[12px] text-muted hover:bg-hover hover:text-fg"
      >
        <ExternalLink size={12} />
        {t('Release notes')}
      </button>
      <Button
        size="sm"
        variant="primary"
        className="h-7 shrink-0 px-2.5 text-[12px]"
        onClick={() => void window.octo.openExternal(update.downloadUrl || update.url)}
      >
        <Download size={13} />
        {t('Download')}
      </Button>
      <button
        type="button"
        onClick={dismiss}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-fg"
        title={t('Skip this version')}
        aria-label={t('Skip this version')}
      >
        <X size={14} />
      </button>
    </div>
  )
}
