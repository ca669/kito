import { Loader2, X } from 'lucide-react'
import { type ButtonHTMLAttributes, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { create } from 'zustand'
import type { Address } from '../../../shared/types'
import { colorFor, displayName, initials } from '../lib/format'
import { t } from '../../../shared/i18n'

export function cx(...c: (string | false | null | undefined)[]): string {
  return c.filter(Boolean).join(' ')
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'soft' | 'danger' | 'outline'; size?: 'sm' | 'md' }

export function Button({ variant = 'soft', size = 'md', className, ...p }: BtnProps) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap',
        size === 'sm' ? 'h-7 px-2.5 text-[12.5px]' : 'h-8.5 px-3.5 text-[13px]',
        variant === 'primary' && 'bg-accent text-accent-fg hover:brightness-110 shadow-sm',
        variant === 'soft' && 'bg-surface-2 text-fg border border-line hover:bg-hover',
        variant === 'ghost' && 'text-fg hover:bg-hover',
        variant === 'outline' && 'border border-line text-fg hover:bg-hover',
        variant === 'danger' && 'bg-danger/10 text-danger border border-danger/25 hover:bg-danger/18 hover:border-danger/35',
        className,
      )}
    />
  )
}

export function IconButton({ className, active, danger, size = 'md', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; danger?: boolean; size?: 'sm' | 'md' }) {
  return (
    <button
      {...p}
      className={cx(
        'inline-flex items-center justify-center rounded-lg transition-colors disabled:opacity-40',
        size === 'sm' ? 'h-7 w-7' : 'h-8 w-8',
        danger
          ? 'text-danger hover:bg-danger/15 hover:text-danger'
          : active
            ? 'bg-accent-soft text-accent'
            : 'text-muted hover:bg-hover hover:text-fg',
        className,
      )}
    />
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('animate-spin', className)} size={16} />
}

const failedLogoDomains = new Set<string>()
const loadedLogoDomains = new Set<string>()

function logoDomain(email?: string): string | null {
  if (!email || !email.includes('@')) return null
  const d = email.split('@').pop()?.trim().toLowerCase() || ''
  return d.includes('.') ? d : null
}

export function Avatar({
  addr, size = 34, className, ringColor, showLogo = true,
}: {
  addr: Address | null | undefined; size?: number; className?: string; ringColor?: string | null; showLogo?: boolean
}) {
  const key = addr?.email || '?'
  const domain = showLogo ? logoDomain(addr?.email) : null
  const [status, setStatus] = useState<'idle' | 'loaded' | 'failed'>(() => {
    if (!domain || failedLogoDomains.has(domain)) return 'failed'
    if (loadedLogoDomains.has(domain)) return 'loaded'
    return 'idle'
  })

  useEffect(() => {
    if (!domain || failedLogoDomains.has(domain)) setStatus('failed')
    else if (loadedLogoDomains.has(domain)) setStatus('loaded')
    else setStatus('idle')
  }, [domain])

  const innerSize = ringColor ? Math.max(20, size - 5) : size
  const inner = (
    <div
      className={cx('relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold text-white', !ringColor && className)}
      style={{ width: innerSize, height: innerSize, background: status === 'loaded' ? '#ffffff' : colorFor(key), fontSize: innerSize * 0.38 }}
      title={addr ? `${displayName(addr)} <${addr.email}>` : ''}
    >
      {status !== 'loaded' && initials(addr)}
      {domain && status !== 'failed' && (
        <img
          src={`octo-avatar://logo/${encodeURIComponent(addr!.email)}`}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => {
            loadedLogoDomains.add(domain)
            setStatus('loaded')
          }}
          onError={() => {
            failedLogoDomains.add(domain)
            setStatus('failed')
          }}
          className={cx('absolute inset-0 h-full w-full object-cover transition-opacity', status === 'loaded' ? 'opacity-100' : 'opacity-0')}
        />
      )}
    </div>
  )

  if (!ringColor) {
    return inner
  }
  return (
    <div
      className={cx('flex shrink-0 items-center justify-center rounded-full', className)}
      style={{ width: size, height: size, border: `1.5px solid ${ringColor}` }}
      title={addr ? `${displayName(addr)} <${addr.email}>` : ''}
    >
      {inner}
    </div>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <span className="kbd">{children}</span>
}

let modalWinSeq = 0

function copyStylesToWindow(targetDoc: Document): void {
  targetDoc.documentElement.className = document.documentElement.className
  for (const attr of Array.from(document.documentElement.attributes)) {
    if (attr.name.startsWith('data-')) {
      targetDoc.documentElement.setAttribute(attr.name, attr.value)
    }
  }
  for (const node of Array.from(document.head.querySelectorAll('link[rel="stylesheet"], style'))) {
    targetDoc.head.appendChild(node.cloneNode(true))
  }
  const baseStyle = targetDoc.createElement('style')
  baseStyle.textContent = 'html,body,#kito-modal-root{margin:0;padding:0;height:100%;width:100%;overflow:hidden;}'
  targetDoc.head.appendChild(baseStyle)
}

export function Modal({
  open, onClose, title, children, width = 560, footer,
}: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; width?: number; footer?: ReactNode }) {
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null)
  const [fallback, setFallback] = useState(false)
  const popupRef = useRef<Window | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const canSpawnNative = typeof window !== 'undefined' && !window.__OCTO_WEB__ && typeof window.octo?.openComposeWindow === 'function'
  const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform)

  useEffect(() => {
    if (!open || !canSpawnNative) {
      setMountNode(null)
      setFallback(false)
      return
    }
    const id = `kito-modal:${++modalWinSeq}`
    const popup = window.open('about:blank', id, `width=${width},height=520,resizable=yes`)
    if (!popup) {
      setFallback(true)
      return
    }
    popupRef.current = popup
    setFallback(false)
    copyStylesToWindow(popup.document)
    popup.document.title = typeof title === 'string' ? title : 'Kito'
    const root = popup.document.createElement('div')
    root.id = 'kito-modal-root'
    popup.document.body.appendChild(root)
    setMountNode(root)

    let closingFromParent = false
    const onUnload = () => {
      if (!closingFromParent) {
        onCloseRef.current()
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
      }
    }
    popup.addEventListener('beforeunload', onUnload)
    popup.addEventListener('keydown', onKey, true)

    return () => {
      closingFromParent = true
      popup.removeEventListener('beforeunload', onUnload)
      popup.removeEventListener('keydown', onKey, true)
      if (!popup.closed) {
        popup.close()
      }
      popupRef.current = null
      setMountNode(null)
    }
  }, [open, canSpawnNative, width])

  useEffect(() => {
    if (popupRef.current && !popupRef.current.closed && typeof title === 'string') {
      popupRef.current.document.title = title
    }
  }, [title])

  // Auto-fit native dialog height to its rendered content
  useEffect(() => {
    const popup = popupRef.current
    const el = contentRef.current
    if (!mountNode || !popup || !el) {
      return
    }
    const fit = () => {
      if (popup.closed) {
        return
      }
      const chromeH = Math.max(0, popup.outerHeight - popup.innerHeight)
      const headerH = title !== undefined ? 44 : 0
      const footerH = footer ? 58 : 0
      const maxH = Math.min(760, Math.floor((popup.screen?.availHeight || 900) * 0.85))
      const desired = Math.min(maxH, Math.max(220, Math.ceil(el.scrollHeight) + headerH + footerH + chromeH + 4))
      if (Math.abs(popup.outerHeight - desired) > 12) {
        popup.resizeTo(width, desired)
      }
      if (scrollRef.current && scrollRef.current.scrollTop > 0 && scrollRef.current.scrollTop < 60) {
        scrollRef.current.scrollTop = 0
      }
    }
    const raf = requestAnimationFrame(fit)
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [mountNode, width])

  useEffect(() => {
    if (!open || (canSpawnNative && !fallback)) {
      return
    }
    const h = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), onClose())
    window.addEventListener('keydown', h, true)
    return () => window.removeEventListener('keydown', h, true)
  }, [open, onClose, canSpawnNative, fallback])

  if (!open) {
    return null
  }

  if (canSpawnNative && !fallback) {
    if (!mountNode) {
      return null
    }
    return createPortal(
      <div className="flex h-full w-full flex-col bg-surface text-fg">
        {title !== undefined && (
          <div className={cx('titlebar-drag flex h-11 shrink-0 items-center border-b border-line', isMac ? 'justify-center px-[88px]' : 'px-5')}>
            <div className="truncate text-[14px] font-semibold text-fg">{title}</div>
          </div>
        )}
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
          <div ref={contentRef}>{children}</div>
        </div>
        {footer && <div className="flex shrink-0 justify-end gap-2 border-t border-line bg-surface px-5 py-3">{footer}</div>}
      </div>,
      mountNode,
    )
  }

  return createPortal(
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[60] flex items-start justify-center bg-black/35 pt-[8vh] backdrop-blur-[1px]" onMouseDown={onClose}>
      <div
        className="anim-in flex max-h-[84vh] flex-col overflow-hidden rounded-2xl border border-line bg-surface"
        style={{ width, maxWidth: 'calc(100vw - 20px)', boxShadow: 'var(--shadow)' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {title !== undefined && (
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div className="text-[15px] font-semibold">{title}</div>
            <IconButton onClick={onClose} aria-label={t('Close')}>
              <X size={16} />
            </IconButton>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

export interface MenuItem {
  label: string
  icon?: ReactNode
  hint?: string
  danger?: boolean
  disabled?: boolean
  onClick?: () => void
  separator?: boolean
}

/** Dropdown/context menu anchored to a point or element. */
export function Menu({ items, anchor, onClose }: { items: MenuItem[]; anchor: { x: number; y: number; placement?: 'down' | 'up' } | null; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  useLayoutEffect(() => {
    if (!anchor || !ref.current) {
      setPos(null)
      return
    }
    const r = ref.current.getBoundingClientRect()
    const rawY = anchor.placement === 'up' ? anchor.y - r.height - 6 : anchor.y
    setPos({
      x: Math.max(8, Math.min(anchor.x, window.innerWidth - r.width - 8)),
      y: Math.max(8, Math.min(rawY, window.innerHeight - r.height - 8)),
    })
  }, [anchor, items.length])
  useEffect(() => {
    if (!anchor) return
    const onDown = (e: MouseEvent) => {
      if (ref.current?.contains(e.target as Node)) return
      onClose()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      onClose()
    }
    const close = () => onClose()
    window.addEventListener('mousedown', onDown, true)
    window.addEventListener('keydown', key, true)
    window.addEventListener('blur', close)
    return () => {
      window.removeEventListener('mousedown', onDown, true)
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('blur', close)
    }
  }, [anchor, onClose])
  if (!anchor) return null
  return createPortal(
    <div
      ref={ref}
      className="anim-in fixed z-[60] min-w-[216px] rounded-xl border border-line bg-surface/95 p-1.5 backdrop-blur-md"
      style={{ left: pos?.x ?? anchor.x, top: pos?.y ?? anchor.y, boxShadow: 'var(--shadow)' }}
      onMouseDown={(e) => e.stopPropagation()}
    >
      {items.map((it, i) =>
        it.separator ? (
          <div key={i} className="mx-1.5 my-1 border-t border-line/80" />
        ) : (
          <button
            key={i}
            disabled={it.disabled}
            onClick={() => {
              onClose()
              it.onClick?.()
            }}
            className={cx(
              'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-[13px] transition-colors disabled:opacity-40',
              it.danger ? 'text-danger hover:bg-danger/10' : 'text-fg hover:bg-hover',
            )}
          >
            <span className={cx('flex w-4 shrink-0 justify-center', it.danger ? 'text-danger' : 'text-muted')}>{it.icon}</span>
            <span className="flex-1 truncate">{it.label}</span>
            {it.hint && <span className="ml-2 shrink-0 font-mono text-[11px] text-faint">{it.hint}</span>}
          </button>
        ),
      )}
    </div>,
    document.body,
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex cursor-default items-start gap-3 py-1.5">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors', checked ? 'bg-accent' : 'bg-line')}
      >
        <span className={cx('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', checked ? 'left-[18px]' : 'left-0.5')} />
      </button>
      {(label || hint) && (
        <span className="flex flex-col">
          <span className="text-[13.5px]">{label}</span>
          {hint && <span className="text-[12px] text-muted">{hint}</span>}
        </span>
      )}
    </label>
  )
}

export function Field({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 py-1.5">
      <span className="text-[12.5px] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-[12px] text-faint">{hint}</span>}
    </label>
  )
}

export const inputCls =
  'h-9 w-full rounded-lg border border-line bg-surface px-3 text-[13.5px] text-fg outline-none placeholder:text-faint focus:border-accent'

export function Select<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; className?: string }) {
  const base = className && /\bw-/.test(className) ? inputCls.replace(/\bw-full\b/, '') : inputCls
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)} className={cx(base, 'pr-8', className)}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function Empty({ icon, title, hint }: { icon?: ReactNode; title: ReactNode; hint?: ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center text-muted">
      {icon && <div className="mb-1 text-faint">{icon}</div>}
      <div className="text-[14.5px] font-medium text-fg">{title}</div>
      {hint && <div className="max-w-sm text-[12.5px]">{hint}</div>}
    </div>
  )
}

// ---------- text prompt (window.prompt is not available in Electron) ----------

interface PromptReq {
  title: string
  value: string
  placeholder?: string
  resolve: (v: string | null) => void
}
const usePrompt = create<{ req: PromptReq | null }>(() => ({ req: null }))

export function askText(title: string, value = '', placeholder?: string): Promise<string | null> {
  return new Promise((resolve) => usePrompt.setState({ req: { title, value, placeholder, resolve } }))
}

export function PromptHost() {
  const req = usePrompt((s) => s.req)
  const [v, setV] = useState('')
  useEffect(() => setV(req?.value || ''), [req])
  const close = (val: string | null) => {
    req?.resolve(val)
    usePrompt.setState({ req: null })
  }
  return (
    <Modal open={!!req} onClose={() => close(null)} title={req?.title} width={440}
      footer={<><Button variant="ghost" onClick={() => close(null)}>{t('Cancel')}</Button><Button variant="primary" onClick={() => close(v.trim() || null)}>OK</Button></>}>
      <div className="p-5">
        <input autoFocus className={inputCls} value={v} placeholder={req?.placeholder} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && close(v.trim() || null)} />
      </div>
    </Modal>
  )
}
