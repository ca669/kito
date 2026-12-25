import DOMPurify from 'dompurify'
import {
  Bell, Bot, CalendarDays, Check, CheckSquare, ChevronDown, ChevronLeft, ChevronRight, Download, ExternalLink, Eye, EyeOff, KeyRound, Lock, Server, Smartphone, Unplug, Copy, Inbox, Keyboard, Mail, Palette, PenLine, Plus, RefreshCw, Search, Sparkles, Trash2, Wand2, Workflow, X, Info, FileText,
} from 'lucide-react'
import { Fragment, type ReactNode, useEffect, useState } from 'react'
import type { TaskIntegrationView, TaskProvider } from '../../../core/integrations'
import type { PgpKeyRecord } from '../../../core/pgp'
import type { Account, AgentAccess, AppSettings, ColorPalette, Rule, RuleAction, RuleCondition, Signature, Template } from '../../../shared/types'
import { dateLocale, getLang, LANGUAGES, t, tp } from '../../../shared/i18n'
import logo from '../assets/logo.svg'
import { api, errorText } from '../lib/api'
import { copyText, fullDate } from '../lib/format'
import { useNarrow } from '../lib/narrow'
import { useStore } from '../lib/store'
import AccountWizard from './AccountWizard'
import { Button, cx, Field, IconButton, inputCls, Modal, Select, Spinner, Toggle } from '../components/ui'
import type { UpdateCheckResult } from '../../../shared/updates'
import { APP_VERSION } from '../../../shared/version'

type Tab = 'accounts' | 'server' | 'general' | 'inbox' | 'notifications' | 'signatures' | 'templates' | 'rules' | 'pgp' | 'ai' | 'agents' | 'calendars' | 'integrations' | 'shortcuts' | 'about'

interface TabItem {
  id: Tab
  label: string
  icon: ReactNode
}

const TAB_GROUPS: { title: string; items: TabItem[] }[] = [
  {
    title: t('General'),
    items: [
      { id: 'general', label: t('Appearance & general'), icon: <Palette size={15} /> },
      { id: 'notifications', label: t('Notifications'), icon: <Bell size={15} /> },
      { id: 'shortcuts', label: t('Keyboard shortcuts'), icon: <Keyboard size={15} /> },
    ],
  },
  {
    title: t('Mail'),
    items: [
      { id: 'accounts', label: t('Accounts'), icon: <Mail size={15} /> },
      { id: 'inbox', label: t('Inbox & Gatekeeper'), icon: <Inbox size={15} /> },
      { id: 'signatures', label: t('Signatures'), icon: <PenLine size={15} /> },
      { id: 'templates', label: t('Templates'), icon: <FileText size={15} /> },
      { id: 'rules', label: t('Rules'), icon: <Workflow size={15} /> },
      { id: 'pgp', label: 'OpenPGP', icon: <Lock size={15} /> },
    ],
  },
  {
    title: t('Calendar & AI'),
    items: [
      { id: 'calendars', label: t('Calendars'), icon: <CalendarDays size={15} /> },
      { id: 'integrations', label: t('Integrations'), icon: <CheckSquare size={15} /> },
      { id: 'ai', label: 'AI', icon: <Sparkles size={15} /> },
      { id: 'agents', label: t('AI agents & CLI'), icon: <Bot size={15} /> },
    ],
  },
  {
    title: t('System'),
    items: [
      { id: 'server', label: t('Home server'), icon: <Server size={15} /> },
      { id: 'about', label: t('About'), icon: <Info size={15} /> },
    ],
  },
]

const ALL_TABS = TAB_GROUPS.flatMap((g) => g.items)

/** Puts JSX (e.g. <code>) into the {slots} of an already translated text, so the translation decides the word order. */
function rich(text: string, slots: Record<string, ReactNode>): ReactNode {
  return text.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? <Fragment key={i}>{slots[part]}</Fragment> : part))
}

function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="mb-6">
      <div className="mb-1 px-0.5 text-[13.5px] font-semibold text-fg">{title}</div>
      {hint && <div className="mb-2.5 px-0.5 text-[12.5px] leading-relaxed text-muted">{hint}</div>}
      <div className="rounded-2xl border border-line bg-surface px-5 py-3">{children}</div>
    </div>
  )
}

function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div className="inline-flex w-fit self-start flex-wrap gap-1 rounded-xl border border-line bg-surface-2/80 p-1">
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cx(
              'rounded-lg px-3 py-1.5 text-[12.5px] transition-all',
              active ? 'bg-surface font-medium text-fg shadow-sm' : 'text-muted hover:text-fg',
            )}
          >
            {opt.label}
          </button>
        )
      })}
    </div>
  )
}

const IS_MAC = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform)
const IS_WIN = typeof navigator !== 'undefined' && /win/i.test(navigator.platform)

function useSettings(): [AppSettings, (p: Partial<AppSettings>) => void] {
  const { settings, updateSettings } = useStore()
  return [settings!, (p) => void updateSettings(p)]
}

const ACCESS: { value: AgentAccess; label: string }[] = [
  { value: 'none', label: t('No access') },
  { value: 'read', label: t('Read only') },
  { value: 'triage', label: t('Triage (drafts, actions)') },
  { value: 'send', label: t('Send (+ calendar)') },
]

function AccountsTab() {
  const { accounts, sync, refreshMeta, toast } = useStore()
  const [adding, setAdding] = useState(false)
  const [edit, setEdit] = useState<Account | null>(null)
  const [signatures, setSignatures] = useState<Signature[]>([])
  const [identities, setIdentities] = useState<{ id: number; account_id: number; email: string; name: string; signature_id: number | null; is_default: number }[]>([])
  const load = async () => {
    setSignatures(await api.listSignatures())
    setIdentities((await api.listIdentities()) as typeof identities)
  }
  useEffect(() => void load(), [accounts])
  return (
    <>
      <Section title={t('Mail accounts')} hint={t('Passwords are stored {where}, not in the app database.', { where: useStore.getState().secretStore })}>
        {accounts.map((a) => {
          const st = sync[a.id]
          const ids = identities.filter((i) => i.account_id === a.id)
          return (
            <div key={a.id} className="flex items-center gap-3 border-b border-line py-3 last:border-0">
              <span className="h-3 w-3 rounded-full" style={{ background: a.color || 'var(--accent)' }} />
              <div className="min-w-0 flex-1">
                <div className="font-medium">{a.label || a.name} <span className="font-normal text-muted">&lt;{a.email}&gt;</span></div>
                <div className="text-[12px] text-muted">
                  {a.imap_host} · {a.auth === 'password' ? t('password') : 'OAuth'} · {st?.state === 'error' ? <span className="text-danger">{st.error}</span> : a.last_sync ? t('synced {when}', { when: fullDate(a.last_sync) }) : t('not synced yet')}
                </div>
                {ids.length > 1 && <div className="text-[12px] text-faint">{t('Aliases:')} {ids.filter((i) => !i.is_default).map((i) => i.email).join(', ')}</div>}
              </div>
              <Select
                className="h-8 w-44 shrink-0 text-[12.5px]"
                value={String(ids.find((i) => i.is_default)?.signature_id ?? '')}
                onChange={async (v) => (await api.setDefaultSignature(a.id, v ? Number(v) : null), void load())}
                options={[
                  { value: '', label: t('No signature') },
                  ...signatures.map((s) => ({ value: String(s.id), label: s.name })),
                ]}
              />
              <Button size="sm" onClick={() => setEdit(a)}>{t('Edit')}</Button>
            </div>
          )
        })}
        <div className="py-2">
          <Button variant="ghost" size="sm" onClick={() => setAdding(true)}><Plus size={14} /> {t('Add account')}</Button>
        </div>
      </Section>
      <div className="mb-6">
        <div className="mb-1 px-0.5 text-[13.5px] font-semibold text-fg">{t('OAuth sign-in (optional)')}</div>
        <div className="mb-2.5 px-0.5 text-[12.5px] leading-relaxed text-muted">
          {t('Your own Google/Microsoft app IDs for signing in without a password and for Google Calendar access.')}
        </div>
        <OAuthClients />
      </div>
      <Modal open={adding} onClose={() => setAdding(false)} title={t('Add account')} width={620}>
        <AccountWizard onDone={() => setAdding(false)} />
      </Modal>
      {edit && <EditAccount account={edit} onClose={() => (setEdit(null), void refreshMeta(), void load())} onError={(m) => toast({ level: 'error', message: m })} />}
    </>
  )
}

function OAuthClients() {
  const [g, setG] = useState({ clientId: '', clientSecret: '' })
  const [savedG, setSavedG] = useState(false)
  const [m, setM] = useState({ clientId: '' })
  const [savedM, setSavedM] = useState(false)
  const [open, setOpen] = useState<'google' | 'microsoft' | null>(null)
  const [busy, setBusy] = useState<'google' | 'microsoft' | null>(null)
  const toast = useStore((s) => s.toast)

  useEffect(() => {
    void api.getKV('oauth.google', null).then((raw) => {
      const v = raw as { clientId?: string; clientSecret?: string } | null
      setG({ clientId: v?.clientId || '', clientSecret: v?.clientSecret || '' })
      setSavedG(!!v?.clientId)
    })
    void api.getKV('oauth.microsoft', null).then((raw) => {
      const id = (raw as { clientId?: string } | null)?.clientId || ''
      setM({ clientId: id })
      setSavedM(!!id)
    })
  }, [])

  const saveGoogle = async (clear = false) => {
    setBusy('google')
    try {
      const next = clear ? { clientId: '', clientSecret: '' } : { clientId: g.clientId.trim(), clientSecret: g.clientSecret.trim() }
      await api.setKV('oauth.google', next.clientId ? next : null)
      setG(next)
      setSavedG(!!next.clientId)
      toast({ level: 'success', message: t('Saved') })
    } finally {
      setBusy(null)
    }
  }

  const saveMicrosoft = async (clear = false) => {
    setBusy('microsoft')
    try {
      const next = clear ? { clientId: '' } : { clientId: m.clientId.trim() }
      await api.setKV('oauth.microsoft', next.clientId ? next : null)
      setM(next)
      setSavedM(!!next.clientId)
      toast({ level: 'success', message: t('Saved') })
    } finally {
      setBusy(null)
    }
  }

  const providers = [
    {
      id: 'google' as const,
      title: 'Google',
      hint: t('Gmail OAuth sign-in & Google Calendar access'),
      badge: 'G',
      color: '#4285f4',
      configured: savedG,
      consoleLabel: 'Google Cloud Console',
      consoleUrl: 'https://console.cloud.google.com/apis/credentials',
    },
    {
      id: 'microsoft' as const,
      title: 'Microsoft',
      hint: t('Outlook & Microsoft 365 OAuth sign-in'),
      badge: 'M',
      color: '#0078d4',
      configured: savedM,
      consoleLabel: 'Microsoft Entra Portal',
      consoleUrl: 'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade',
    },
  ]

  return (
    <div className="flex flex-col gap-2.5">
      {providers.map((p) => {
        const isOpen = open === p.id
        return (
          <div key={p.id} className="overflow-hidden rounded-2xl border border-line bg-surface transition-colors">
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : p.id)}
              className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-hover/60"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-bold text-white shadow-sm"
                style={{ background: p.color }}
              >
                {p.badge}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[13.5px] font-semibold text-fg">{p.title}</span>
                  {p.configured ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
                      <span className="h-1.5 w-1.5 rounded-full bg-success" />
                      {t('Configured')}
                    </span>
                  ) : (
                    <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-faint">
                      {t('Not set')}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 truncate text-[12px] text-muted">{p.hint}</div>
              </div>
              <span className="text-muted">
                {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </span>
            </button>

            {isOpen && (
              <div className="border-t border-line bg-bg/40 px-4 py-4">
                {p.id === 'google' ? (
                  <div className="grid grid-cols-2 gap-x-4 max-md:grid-cols-1">
                    <Field label="Client ID">
                      <input
                        className={inputCls}
                        placeholder="1234567890-….apps.googleusercontent.com"
                        value={g.clientId}
                        onChange={(e) => setG({ ...g, clientId: e.target.value })}
                      />
                    </Field>
                    <Field label="Client secret">
                      <input
                        className={inputCls}
                        type="password"
                        placeholder="GOCSPX-…"
                        value={g.clientSecret}
                        onChange={(e) => setG({ ...g, clientSecret: e.target.value })}
                      />
                    </Field>
                  </div>
                ) : (
                  <Field label="Application (client) ID">
                    <input
                      className={inputCls}
                      placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                      value={m.clientId}
                      onChange={(e) => setM({ clientId: e.target.value })}
                    />
                  </Field>
                )}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
                  <button
                    type="button"
                    onClick={() => void window.octo.openExternal(p.consoleUrl)}
                    className="inline-flex items-center gap-1 text-[12px] text-accent hover:underline"
                  >
                    {p.consoleLabel}
                    <ExternalLink size={12} />
                  </button>
                  <div className="flex items-center gap-2">
                    {p.configured && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy === p.id}
                        onClick={() => void (p.id === 'google' ? saveGoogle(true) : saveMicrosoft(true))}
                      >
                        {t('Clear')}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busy === p.id}
                      onClick={() => void (p.id === 'google' ? saveGoogle(false) : saveMicrosoft(false))}
                    >
                      {t('Save')}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

const ACCOUNT_COLORS = [
  '#5b4cf0',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#84cc16',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#ec4899',
  '#64748b',
]

function EditAccount({ account, onClose, onError }: { account: Account; onClose: () => void; onError: (m: string) => void }) {
  const [a, setA] = useState(account)
  const [password, setPassword] = useState('')
  const [alias, setAlias] = useState('')
  const [showServers, setShowServers] = useState(false)
  const [busy, setBusy] = useState(false)
  const activeColor = (a.color || ACCOUNT_COLORS[0]).toLowerCase()
  const isCustomColor = !ACCOUNT_COLORS.includes(activeColor)
  const save = async () => {
    setBusy(true)
    try {
      const patch: Record<string, unknown> = {
        name: a.name, label: a.label || '', color: a.color, sync_days: a.sync_days, notify: a.notify, enabled: a.enabled,
        imap_host: a.imap_host, imap_port: a.imap_port, imap_secure: a.imap_secure, smtp_host: a.smtp_host, smtp_port: a.smtp_port, smtp_secure: a.smtp_secure, username: a.username,
      }
      if (password) patch.password = password
      await api.updateAccount(a.id, patch)
      if (alias.trim()) await api.addIdentity(a.id, alias.trim(), a.name)
      onClose()
    } catch (e) {
      onError(errorText(e))
    }
    setBusy(false)
  }
  return (
    <Modal open onClose={onClose} title={t('Account {email}', { email: account.email })} width={640} footer={
      <>
        <Button variant="danger" className="mr-auto" onClick={async () => {
          if (!window.confirm(t('Remove the account {email} from Kito? Your mail on the server stays untouched.', { email: account.email }))) return
          await api.removeAccount(account.id)
          onClose()
        }}><Trash2 size={14} /> {t('Remove account')}</Button>
        <Button variant="ghost" onClick={onClose}>{t('Cancel')}</Button>
        <Button variant="primary" disabled={busy} onClick={() => void save()}>{busy && <Spinner />} {t('Save')}</Button>
      </>
    }>
      <div className="grid grid-cols-2 max-md:grid-cols-1 gap-x-4 gap-y-1 p-5">
        <div className="col-span-2 pb-1">
          <Field label={t('Color')}>
            <div className="flex flex-wrap items-center gap-2.5 py-1">
              {ACCOUNT_COLORS.map((hex) => {
                const selected = activeColor === hex
                return (
                  <button
                    key={hex}
                    type="button"
                    title={hex}
                    onClick={() => setA({ ...a, color: hex })}
                    className="flex h-6 w-6 items-center justify-center rounded-full transition-transform hover:scale-110"
                    style={{
                      background: hex,
                      boxShadow: selected ? `0 0 0 2px var(--surface), 0 0 0 4px ${hex}` : undefined,
                    }}
                  >
                    {selected && <Check size={13} className="text-white" />}
                  </button>
                )
              })}
              <label
                title={t('Custom color (RGB)')}
                className={cx(
                  'relative inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[11.5px] font-medium transition-colors hover:bg-hover',
                  isCustomColor ? 'border-accent bg-accent-soft text-accent' : 'border-line bg-surface text-muted',
                )}
              >
                {isCustomColor ? (
                  <span className="h-3 w-3 rounded-full border border-black/15" style={{ background: activeColor }} />
                ) : (
                  <Palette size={12} />
                )}
                <span>RGB</span>
                <input
                  type="color"
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  value={activeColor}
                  onChange={(e) => setA({ ...a, color: e.target.value })}
                />
              </label>
            </div>
          </Field>
        </div>
        <Field label={t('Sender name')}><input className={inputCls} value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} /></Field>
        <Field label={t('Mailbox name')} hint={t('Shown in the left sidebar (optional).')}>
          <input className={inputCls} placeholder={t('e.g. Personal, Work')} value={a.label || ''} onChange={(e) => setA({ ...a, label: e.target.value })} />
        </Field>
        <Field label={t('Notifications')}>
          <Select value={a.notify} onChange={(v) => setA({ ...a, notify: v })} options={[{ value: 'smart', label: t('Smart (people and priority senders)') }, { value: 'all', label: t('All') }, { value: 'none', label: t('Off') }]} />
        </Field>
        <Field label={t('Sync history (days)')}><input className={inputCls} value={a.sync_days} onChange={(e) => setA({ ...a, sync_days: Number(e.target.value) || 90 })} /></Field>
        <div className="col-span-2">
          <Field label={t('Add alias (sender address)')}><input className={inputCls} placeholder={t('e.g. office@yourcompany.com')} value={alias} onChange={(e) => setAlias(e.target.value)} /></Field>
        </div>
        <div className="col-span-2">
          <Toggle checked={a.enabled} onChange={(v) => setA({ ...a, enabled: v })} label={t('Account enabled')} hint={t('A disabled account is not synced.')} />
        </div>
        <div className="col-span-2 mt-2 border-t border-line pt-2">
          <button
            type="button"
            onClick={() => setShowServers((v) => !v)}
            className="flex items-center gap-1.5 py-1 text-[12.5px] font-semibold text-muted hover:text-fg"
          >
            {showServers ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            {t('Servers')}
          </button>
        </div>
        {showServers && (
          <>
            <Field label="IMAP"><input className={inputCls} value={a.imap_host} onChange={(e) => setA({ ...a, imap_host: e.target.value })} /></Field>
            <Field label={t('IMAP port')}><input className={inputCls} value={a.imap_port} onChange={(e) => setA({ ...a, imap_port: Number(e.target.value) })} /></Field>
            <Field label="SMTP"><input className={inputCls} value={a.smtp_host} onChange={(e) => setA({ ...a, smtp_host: e.target.value })} /></Field>
            <Field label={t('SMTP port')}><input className={inputCls} value={a.smtp_port} onChange={(e) => setA({ ...a, smtp_port: Number(e.target.value) })} /></Field>
            <Field label={t('Username')}><input className={inputCls} value={a.username} onChange={(e) => setA({ ...a, username: e.target.value })} /></Field>
            {a.auth === 'password' && (
              <Field label={t('New password (leave empty to keep the current one)')}>
                <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
            )}
            <div className="col-span-2 flex gap-6 pt-1">
              <Toggle checked={a.imap_secure} onChange={(v) => setA({ ...a, imap_secure: v })} label="IMAP SSL" />
              <Toggle checked={a.smtp_secure} onChange={(v) => setA({ ...a, smtp_secure: v })} label="SMTP SSL (465)" />
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}

const PALETTES: { id: ColorPalette; label: () => string; darkBg: string; lightBg: string; accent: string }[] = [
  { id: 'midnight', label: () => t('Midnight'), darkBg: '#1c243b', lightBg: '#eaeef6', accent: '#2563eb' },
  { id: 'amber', label: () => t('Amber'), darkBg: '#2b2317', lightBg: '#efeae0', accent: '#d97706' },
  { id: 'forest', label: () => t('Forest'), darkBg: '#182521', lightBg: '#e9f0ec', accent: '#0f766e' },
  { id: 'indigo', label: () => t('Indigo'), darkBg: '#191922', lightBg: '#ececf3', accent: '#5b4cf0' },
  { id: 'mono', label: () => t('Monochrome'), darkBg: '#161619', lightBg: '#f0f0f2', accent: '#52525b' },
]

function GeneralTab() {
  const [s, set] = useSettings()
  const { accounts } = useStore()
  const activePalette = s.palette || 'midnight'
  const startupLabel = IS_MAC
    ? t('Launch when macOS starts')
    : IS_WIN
      ? t('Launch when Windows starts')
      : t('Launch at system startup')
  return (
    <>
      <Section title={t('Appearance')}>
        <Field label={t('Language')} hint={t('The window reloads to apply the language.')}>
          <Select value={s.language} onChange={(v) => set({ language: v })} options={LANGUAGES.map((l) => ({ value: l.value, label: l.value === 'auto' ? t('Automatic (system language)') : l.label }))} />
        </Field>
        <Field label={t('Theme')}>
          <SegmentedControl
            value={s.theme}
            onChange={(v) => set({ theme: v })}
            options={[
              { value: 'system', label: t('Match system') },
              { value: 'light', label: t('Light') },
              { value: 'dark', label: t('Dark') },
            ]}
          />
        </Field>
        <Field label={t('Color theme')}>
          <div className="grid grid-cols-5 max-md:grid-cols-2 gap-2 pt-0.5">
            {PALETTES.map((p) => {
              const active = activePalette === p.id
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => set({ palette: p.id })}
                  className={cx(
                    'flex flex-col items-center gap-1.5 rounded-xl border p-2 text-[12px] transition-all hover:bg-hover',
                    active ? 'border-accent bg-accent-soft font-medium text-fg' : 'border-line bg-surface text-muted',
                  )}
                >
                  <span className="flex h-7 w-full overflow-hidden rounded-lg border border-black/10">
                    <span className="h-full w-1/2" style={{ background: p.darkBg }} />
                    <span className="h-full w-1/4" style={{ background: p.lightBg }} />
                    <span className="h-full w-1/4" style={{ background: p.accent }} />
                  </span>
                  <span>{p.label()}</span>
                </button>
              )
            })}
          </div>
        </Field>
        <Field label={t('List density')}>
          <SegmentedControl
            value={s.density}
            onChange={(v) => set({ density: v })}
            options={[
              { value: 'comfortable', label: t('Comfortable') },
              { value: 'compact', label: t('Compact') },
            ]}
          />
        </Field>
      </Section>
      <Section title={t('Startup')}>
        <Toggle checked={s.launchAtLogin} onChange={(v) => (set({ launchAtLogin: v }), void window.octo.setLoginItem(v))} label={startupLabel} hint={t('Snoozed messages, reminders and scheduled sends then work without opening the window.')} />
        <Toggle checked={s.minimizeToTray} onChange={(v) => set({ minimizeToTray: v })} label={t('Closing the window keeps the app running in the tray')} />
      </Section>
      <Section title={t('Sending')}>
        <Field label={t('Default sending account')}>
          <Select value={String(s.defaultAccountId ?? '')} onChange={(v) => set({ defaultAccountId: v ? Number(v) : null })} options={[{ value: '', label: t('Last used') }, ...accounts.map((a) => ({ value: String(a.id), label: a.email }))]} />
        </Field>
        <Field label={t('Undo send window')}>
          <div className="flex items-center gap-3 pt-1">
            <input
              type="range"
              min={0}
              max={30}
              value={s.undoSendSeconds}
              onChange={(e) => set({ undoSendSeconds: Number(e.target.value) })}
              className="h-1.5 flex-1 cursor-pointer accent-accent"
            />
            <span className="min-w-[52px] rounded-lg border border-line bg-surface-2 px-2 py-0.5 text-center font-mono text-[12px] text-fg">
              {s.undoSendSeconds === 0 ? t('Off') : `${s.undoSendSeconds} s`}
            </span>
          </div>
        </Field>
        <Toggle
          checked={s.attachmentGuard ?? true}
          onChange={(v) => set({ attachmentGuard: v })}
          label={t('Warn about forgotten attachments')}
          hint={t('Checks your subject and message (English, German, Polish) for attachment keywords when no file is attached.')}
        />
        <Toggle
          checked={s.composeInDialog ?? true}
          onChange={(v) => set({ composeInDialog: v })}
          label={t('Open compose and reply in a dialog')}
          hint={t('When off, replies and forwards open inline below the conversation.')}
        />
      </Section>
    </>
  )
}

function InboxTab() {
  const [s, set] = useSettings()
  return (
    <>
      <Section title="Smart Inbox" hint={t('Automatically sorts mail into People, Notifications and Newsletters (based on headers, Gmail categories and your choices).')}>
        <Toggle checked={s.unifiedInbox ?? true} onChange={(v) => set({ unifiedInbox: v })} label={t('Show unified mailbox (All accounts)')} hint={t('When off, the sidebar shows only your individual mailboxes.')} />
        <Toggle checked={s.smartInbox} onChange={(v) => set({ smartInbox: v })} label={t('Turn on Smart Inbox')} />
        <Toggle checked={s.groupNotifications} onChange={(v) => set({ groupNotifications: v })} label={t('Group notifications into one card')} />
        <Toggle checked={s.groupNewsletters} onChange={(v) => set({ groupNewsletters: v })} label={t('Group newsletters into one card')} />
        <Toggle checked={s.markReadOnOpen} onChange={(v) => set({ markReadOnOpen: v })} label={t('Mark as read when opened')} />
      </Section>
      <Section title={t('Gatekeeper')} hint={t('New senders (people who have never received an email from you) wait in a separate section until you accept or block them.')}>
        <Toggle checked={s.gatekeeper === 'on'} onChange={(v) => set({ gatekeeper: v ? 'on' : 'off' })} label={t('Screen new senders before they reach the Inbox')} />
      </Section>
      <Section title={t('Privacy')}>
        <Field label={t('Remote images in messages')}>
          <Select value={s.loadRemoteImages} onChange={(v) => set({ loadRemoteImages: v })} options={[{ value: 'contacts', label: t('Only from people I know') }, { value: 'always', label: t('Always') }, { value: 'never', label: t('Never (ask)') }]} />
        </Field>
        <Toggle checked={s.loadSenderLogos ?? true} onChange={(v) => set({ loadSenderLogos: v })} label={t('Load sender logos')} hint={t('Shows company logos for sender domains (cached locally, skips personal email providers).')} />
        <Toggle checked={s.blockTrackers} onChange={(v) => set({ blockTrackers: v })} label={t('Block tracking pixels')} hint={t('Removes the invisible images senders use to check whether you have read their message.')} />
      </Section>
      <Section title={t('Snooze & reminders')}>
        <div className="grid grid-cols-2 max-md:grid-cols-1 gap-x-4">
          <Field label={t('“Morning” hour')}><input className={inputCls} type="number" min={5} max={12} value={s.snoozeMorningHour} onChange={(e) => set({ snoozeMorningHour: Number(e.target.value) })} /></Field>
          <Field label={t('“Evening” hour')}><input className={inputCls} type="number" min={15} max={23} value={s.snoozeEveningHour} onChange={(e) => set({ snoozeEveningHour: Number(e.target.value) })} /></Field>
        </div>
      </Section>
      <Section title={t('Downloading')}>
        <Field label={t('Download message content from the last (days)')} hint={t('For full-text search and offline AI. Older content is downloaded when you open a message.')}>
          <input className={inputCls} type="number" min={0} max={365} value={s.bodyPrefetchDays} onChange={(e) => set({ bodyPrefetchDays: Number(e.target.value) })} />
        </Field>
      </Section>
    </>
  )
}

function NotificationsTab() {
  const [s, set] = useSettings()
  const { accounts, refreshMeta } = useStore()
  return (
    <>
      <Section title={t('System notifications')}>
        <Toggle checked={s.notifications} onChange={(v) => set({ notifications: v })} label={t('Show notifications for new mail')} />
        <Toggle checked={s.calendarNotifications !== false} onChange={(v) => set({ calendarNotifications: v })} label={t('Show notifications for calendar events')} />
        <Toggle checked={s.notificationSound} onChange={(v) => set({ notificationSound: v })} label={t('Notification sound')} />
      </Section>
      <Section title={t('Mode per account')} hint={t('“Smart” = only messages from people and priority senders, no newsletters or automated mail.')}>
        {accounts.map((a) => (
          <div key={a.id} className="flex items-center gap-3 py-1.5">
            <span className="flex-1 text-[13.5px]">{a.email}</span>
            <Select value={a.notify} onChange={async (v) => (await api.updateAccount(a.id, { notify: v }), void refreshMeta())} className="w-64" options={[{ value: 'smart', label: t('Smart') }, { value: 'all', label: t('All') }, { value: 'none', label: t('Off') }]} />
          </div>
        ))}
      </Section>
    </>
  )
}

function SignaturesTab() {
  const [list, setList] = useState<Signature[]>([])
  const [edit, setEdit] = useState<{ id?: number; name: string; html: string } | null>(null)
  const load = async () => setList(await api.listSignatures())
  useEffect(() => void load(), [])
  return (
    <Section title={t('Signatures')} hint={t('Choose the default signature for an account in the Accounts tab. You can use plain text or HTML.')}>
      {list.map((s) => (
        <div key={s.id} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
          <div className="min-w-0 flex-1">
            <div className="font-medium">{s.name}</div>
            <div className="truncate text-[12px] text-muted">{s.html.replace(/<[^>]+>/g, ' ')}</div>
          </div>
          <Button size="sm" onClick={() => setEdit(s)}>{t('Edit')}</Button>
          <IconButton danger onClick={async () => window.confirm(t('Delete this signature?')) && (await api.deleteSignature(s.id), void load())}><Trash2 size={14} /></IconButton>
        </div>
      ))}
      <div className="py-2"><Button size="sm" variant="ghost" onClick={() => setEdit({ name: t('My signature'), html: '' })}><Plus size={14} /> {t('New signature')}</Button></div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={t('Signature')} width={620} footer={
        <>
          <Button variant="ghost" onClick={() => setEdit(null)}>{t('Cancel')}</Button>
          <Button variant="primary" onClick={async () => {
            const html = /<[a-z][\s\S]*>/i.test(edit!.html) ? edit!.html : edit!.html.split('\n').map((l) => l.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('<br>')
            await api.saveSignature({ ...edit!, html })
            setEdit(null)
            void load()
          }}>{t('Save')}</Button>
        </>
      }>
        {edit && (
          <div className="p-5">
            <Field label={t('Name')}><input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label={t('Content (text or HTML)')}><textarea className={cx(inputCls, 'h-40 py-2 font-mono text-[12.5px]')} value={edit.html} onChange={(e) => setEdit({ ...edit, html: e.target.value })} /></Field>
            <div className="mt-2 text-[12px] text-muted">{t('Preview:')}</div>
            <div
              className="mt-1 rounded-lg border border-line bg-white p-3 text-[13px] text-black"
              dangerouslySetInnerHTML={{
                __html: DOMPurify.sanitize(/<[a-z][\s\S]*>/i.test(edit.html) ? edit.html : edit.html.replace(/</g, '&lt;').replace(/\n/g, '<br>')),
              }}
            />
          </div>
        )}
      </Modal>
    </Section>
  )
}

function TemplatesTab() {
  const [list, setList] = useState<Template[]>([])
  const [edit, setEdit] = useState<Partial<Template> & { name: string; body?: string } | null>(null)
  const toast = useStore((s) => s.toast)
  const load = async () => setList(await api.listTemplates())
  useEffect(() => void load(), [])
  // {auto3}: a field name in the UI language (the template engine knows the English and Polish names)
  const hint = rich(t('Type fields to fill in as {field}. Automatic: {auto1}, {auto2}, {auto3}.'), {
    field: <code>{'{{' + t('Field name') + '}}'}</code>,
    auto1: <code>{'{{recipient first name}}'}</code>,
    auto2: <code>{'{{my full name}}'}</code>,
    auto3: <code>{getLang() === 'pl' ? '{{imię odbiorcy}}' : '{{recipient name}}'}</code>,
  })
  return (
    <Section title={t('Templates')} hint={hint}>
      {list.map((tpl) => (
        <div key={tpl.id} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
          <div className="min-w-0 flex-1">
            <div className="font-medium">{tpl.name}</div>
            <div className="truncate text-[12px] text-muted">{tpl.subject} {tpl.placeholders.length ? `· ${t('fields: {list}', { list: tpl.placeholders.join(', ') })}` : ''}</div>
          </div>
          <Button size="sm" onClick={() => setEdit({ ...tpl, body: (tpl.html || '').replace(/<br\s*\/?>/g, '\n').replace(/<\/p>\s*<p>/g, '\n\n').replace(/<[^>]+>/g, '') })}>{t('Edit')}</Button>
          <IconButton danger onClick={async () => window.confirm(t('Delete this template?')) && (await api.deleteTemplate(tpl.id), void load())}><Trash2 size={14} /></IconButton>
        </div>
      ))}
      <div className="py-2"><Button size="sm" variant="ghost" onClick={() => setEdit({ name: t('New template'), subject: '', body: '' })}><Plus size={14} /> {t('New template')}</Button></div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={t('Template')} width={660} footer={
        <>
          <Button variant="ghost" onClick={() => setEdit(null)}>{t('Cancel')}</Button>
          <Button variant="primary" onClick={async () => {
            try {
              const html = (edit!.body || '').split(/\n{2,}/).map((p) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}</p>`).join('')
              await api.saveTemplate({ id: edit!.id, name: edit!.name, subject: edit!.subject || '', html })
              setEdit(null)
              void load()
            } catch (e) {
              toast({ level: 'error', message: errorText(e) })
            }
          }}>{t('Save')}</Button>
        </>
      }>
        {edit && (
          <div className="p-5">
            <Field label={t('Name')}><input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label={t('Subject')}><input className={inputCls} value={edit.subject || ''} onChange={(e) => setEdit({ ...edit, subject: e.target.value })} /></Field>
            <Field label={t('Body')}><textarea className={cx(inputCls, 'h-56 py-2')} value={edit.body || ''} onChange={(e) => setEdit({ ...edit, body: e.target.value })} placeholder={t('Hi {{recipient first name}},\n\nhere is the quote for {{Project}}…')} /></Field>
          </div>
        )}
      </Modal>
    </Section>
  )
}

const FIELDS: { value: RuleCondition['field']; label: string }[] = [
  { value: 'from', label: t('Sender') }, { value: 'to', label: t('To') }, { value: 'any_recipient', label: t('To or Cc') }, { value: 'subject', label: t('Subject') },
  { value: 'body', label: t('Body') }, { value: 'account', label: t('Account') }, { value: 'category', label: t('Category') }, { value: 'has_attachment', label: t('Attachment (yes/no)') }, { value: 'list_id', label: t('Mailing list') },
]
const OPS: { value: RuleCondition['op']; label: string }[] = [
  { value: 'contains', label: t('contains') }, { value: 'not_contains', label: t('does not contain') }, { value: 'equals', label: t('is exactly') },
  { value: 'starts_with', label: t('starts with') }, { value: 'ends_with', label: t('ends with') }, { value: 'matches', label: t('matches the regular expression') },
]
const ACTIONS: { value: RuleAction['type']; label: string; needs?: string }[] = [
  { value: 'archive', label: t('Done (archive)') }, { value: 'mark_read', label: t('Mark as read') }, { value: 'pin', label: t('Pin') },
  { value: 'move', label: t('Move to folder'), needs: t('folder path') }, { value: 'label', label: t('Add label (Gmail)'), needs: t('label') },
  { value: 'categorize', label: t('Set category'), needs: 'people / notification / newsletter' }, { value: 'snooze', label: t('Snooze for N hours'), needs: t('number of hours') },
  { value: 'mute', label: t('Mute conversation') }, { value: 'set_aside', label: t('Set aside') }, { value: 'no_notify', label: t('No notification') },
  { value: 'trash', label: t('Move to Trash') }, { value: 'block', label: t('Block sender') },
]

function RulesTab() {
  const [list, setList] = useState<Rule[]>([])
  const [edit, setEdit] = useState<Partial<Rule> & { name: string; conditions: RuleCondition[]; actions: RuleAction[] } | null>(null)
  const [testCount, setTestCount] = useState<number | null>(null)
  const toast = useStore((s) => s.toast)
  const load = async () => setList(await api.listRules())
  useEffect(() => void load(), [])
  return (
    <Section title={t('Rules')} hint={t('They run on new messages arriving in the Inbox (e.g. “from invoices@… → label Accounting and done”).')}>
      {list.map((r) => (
        <div key={r.id} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
          <Toggle checked={r.enabled} onChange={async (v) => (await api.saveRule({ ...r, enabled: v }), void load())} />
          <div className="min-w-0 flex-1">
            <div className="font-medium">{r.name}</div>
            <div className="truncate text-[12px] text-muted">
              {r.conditions.map((c) => t('{field} {op} “{value}”', { field: FIELDS.find((f) => f.value === c.field)?.label ?? '', op: OPS.find((o) => o.value === c.op)?.label ?? '', value: c.value })).join(r.match === 'all' ? ` ${t('and')} ` : ` ${t('or')} `)} → {r.actions.map((a) => ACTIONS.find((x) => x.value === a.type)?.label + (a.value ? ` (${a.value})` : '')).join(', ')} · {t('used {n}×', { n: r.hits })}
            </div>
          </div>
          <Button size="sm" onClick={async () => {
            const n = await api.applyRule(r.id)
            toast({ level: 'success', message: tp(n, 'Applied to {n} existing conversation', 'Applied to {n} existing conversations') })
          }}>{t('Apply now')}</Button>
          <Button size="sm" onClick={() => (setEdit(r), setTestCount(null))}>{t('Edit')}</Button>
          <IconButton danger onClick={async () => window.confirm(t('Delete this rule?')) && (await api.deleteRule(r.id), void load())}><Trash2 size={14} /></IconButton>
        </div>
      ))}
      <div className="py-2"><Button size="sm" variant="ghost" onClick={() => (setEdit({ name: t('New rule'), match: 'all', conditions: [{ field: 'from', op: 'contains', value: '' }], actions: [{ type: 'archive' }] }), setTestCount(null))}><Plus size={14} /> {t('New rule')}</Button></div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={t('Rule')} width={760} footer={
        <>
          {testCount !== null && <span className="mr-auto self-center text-[12.5px] text-muted">{t('Matches {n} of the recent messages in the Inbox', { n: testCount })}</span>}
          <Button variant="ghost" onClick={async () => setTestCount((await api.testRule({ match: edit!.match || 'all', conditions: edit!.conditions })).length)}><Wand2 size={14} /> {t('Test')}</Button>
          <Button variant="primary" onClick={async () => {
            try {
              await api.saveRule(edit!)
              setEdit(null)
              void load()
            } catch (e) {
              toast({ level: 'error', message: errorText(e) })
            }
          }}>{t('Save')}</Button>
        </>
      }>
        {edit && (
          <div className="p-5">
            <Field label={t('Name')}><input className={inputCls} value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <div className="mt-2 flex items-center gap-2 text-[13px]">
              {t('When')}
              <Select className="w-48" value={edit.match || 'all'} onChange={(v) => setEdit({ ...edit, match: v })} options={[{ value: 'all', label: t('all of the conditions') }, { value: 'any', label: t('any of the conditions') }]} />
              {t('are met:')}
            </div>
            {edit.conditions.map((c, i) => (
              <div key={i} className="mt-2 flex gap-2">
                <Select className="w-44" value={c.field} onChange={(v) => setEdit({ ...edit, conditions: edit.conditions.map((x, j) => (j === i ? { ...x, field: v } : x)) })} options={FIELDS} />
                <Select className="w-48" value={c.op} onChange={(v) => setEdit({ ...edit, conditions: edit.conditions.map((x, j) => (j === i ? { ...x, op: v } : x)) })} options={OPS} />
                <input className={inputCls} value={c.value} onChange={(e) => setEdit({ ...edit, conditions: edit.conditions.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                <IconButton onClick={() => setEdit({ ...edit, conditions: edit.conditions.filter((_, j) => j !== i) })}><X size={14} /></IconButton>
              </div>
            ))}
            <Button className="mt-2" size="sm" variant="ghost" onClick={() => setEdit({ ...edit, conditions: [...edit.conditions, { field: 'subject', op: 'contains', value: '' }] })}><Plus size={13} /> {t('Condition')}</Button>
            <div className="mt-4 text-[13px]">{t('Then:')}</div>
            {edit.actions.map((a, i) => (
              <div key={i} className="mt-2 flex gap-2">
                <Select className="w-64" value={a.type} onChange={(v) => setEdit({ ...edit, actions: edit.actions.map((x, j) => (j === i ? { ...x, type: v } : x)) })} options={ACTIONS} />
                {ACTIONS.find((x) => x.value === a.type)?.needs && (
                  <input className={inputCls} placeholder={ACTIONS.find((x) => x.value === a.type)?.needs} value={a.value || ''} onChange={(e) => setEdit({ ...edit, actions: edit.actions.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                )}
                <IconButton onClick={() => setEdit({ ...edit, actions: edit.actions.filter((_, j) => j !== i) })}><X size={14} /></IconButton>
              </div>
            ))}
            <Button className="mt-2" size="sm" variant="ghost" onClick={() => setEdit({ ...edit, actions: [...edit.actions, { type: 'mark_read' }] })}><Plus size={13} /> {t('Action')}</Button>
            <div className="mt-3"><Toggle checked={!!edit.stop} onChange={(v) => setEdit({ ...edit, stop: v })} label={t('Stop processing more rules')} /></div>
          </div>
        )}
      </Modal>
    </Section>
  )
}

function ApiKeyField({
  hasKey,
  placeholder,
  onSave,
  onRemove,
}: {
  hasKey: boolean
  placeholder: string
  onSave: (value: string) => Promise<void>
  onRemove: () => Promise<void>
}) {
  const secretStore = useStore((st) => st.secretStore)
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    const trimmed = value.trim()
    if (!trimmed) {
      return
    }
    setBusy(true)
    try {
      await onSave(trimmed)
      setValue('')
      setShow(false)
      setEditing(false)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      await onRemove()
      setValue('')
      setEditing(false)
    } finally {
      setBusy(false)
    }
  }

  if (hasKey && !editing) {
    return (
      <Field label={t('API key')}>
        <div className="flex items-center gap-2.5 rounded-xl border border-success/30 bg-success/5 px-3 py-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-success/15 text-success">
            <Check size={14} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-[13px] font-medium text-fg">{t('API key saved')}</span>
              <span className="font-mono text-[11px] tracking-widest text-faint">••••••••••••</span>
            </div>
            <div className="truncate text-[11.5px] text-muted">{t('Stored securely {where}', { where: secretStore })}</div>
          </div>
          <Button size="sm" variant="soft" disabled={busy} onClick={() => setEditing(true)}>
            {t('Change')}
          </Button>
          <IconButton size="sm" danger title={t('Remove')} disabled={busy} onClick={() => void remove()}>
            <Trash2 size={14} />
          </IconButton>
        </div>
      </Field>
    )
  }

  return (
    <Field label={t('API key')}>
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <KeyRound size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            autoFocus={editing}
            className={cx(inputCls, 'pl-8 pr-9 font-mono text-[12.5px]')}
            type={show ? 'text' : 'password'}
            placeholder={placeholder}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void submit()
              } else if (e.key === 'Escape' && editing) {
                setValue('')
                setEditing(false)
              }
            }}
          />
          <button
            type="button"
            tabIndex={-1}
            title={show ? t('Hide key') : t('Show key')}
            onClick={() => setShow((v) => !v)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-fg"
          >
            {show ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
        <Button variant="primary" size="sm" disabled={busy || !value.trim()} onClick={() => void submit()}>
          {busy ? <Spinner className="h-3.5 w-3.5" /> : t('Save')}
        </Button>
        {editing && (
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={() => {
              setValue('')
              setShow(false)
              setEditing(false)
            }}
          >
            {t('Cancel')}
          </Button>
        )}
      </div>
    </Field>
  )
}

function AiTab() {
  const [s, set] = useSettings()
  const [status, setStatus] = useState<Awaited<ReturnType<typeof api.aiStatus>> | null>(null)
  const [senderInput, setSenderInput] = useState('')
  const [senderSugg, setSenderSugg] = useState<{ email: string; name: string | null }[]>([])
  const toast = useStore((st) => st.toast)
  const load = async () => setStatus(await api.aiStatus())
  useEffect(() => void load(), [])
  const ai = (p: Partial<AppSettings['ai']>) => set({ ai: { ...s.ai, ...p } })

  useEffect(() => {
    const q = senderInput.trim()
    if (!q || q.startsWith('@')) {
      setSenderSugg([])
      return
    }
    const h = setTimeout(() => {
      void api.suggestContacts(q).then((list) => {
        const existing = new Set((s.ai.autoAnalyzeSenders || []).map((x) => x.toLowerCase()))
        setSenderSugg(list.filter((c) => !existing.has(c.email.toLowerCase())).slice(0, 5))
      }).catch(() => setSenderSugg([]))
    }, 100)
    return () => clearTimeout(h)
  }, [senderInput, s.ai.autoAnalyzeSenders])

  const addAutoSender = (raw: string) => {
    const clean = raw.trim().toLowerCase()
    if (!clean) {
      return
    }
    const valid = clean.startsWith('@')
      ? /^@[^@\s]+\.[^@\s]+$/.test(clean)
      : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(clean)
    if (!valid) {
      toast({ level: 'error', message: t('Enter an email address or @domain (e.g. anna@company.com or @company.com)') })
      return
    }
    const cur = s.ai.autoAnalyzeSenders || []
    if (!cur.some((x) => x.toLowerCase() === clean)) {
      ai({ autoAnalyzeSenders: [...cur, clean] })
    }
    setSenderInput('')
    setSenderSugg([])
  }

  const removeAutoSender = (entry: string) => {
    ai({ autoAnalyzeSenders: (s.ai.autoAnalyzeSenders || []).filter((x) => x !== entry) })
  }

  const ollamaOnline = !!status && status.ollamaModels.length > 0
  const providerCards = [
    {
      id: 'ollama' as const,
      title: 'Ollama',
      subtitle: t('Local, free, private'),
      badge: 'OL',
      color: '#18181b',
      statusText: status ? (ollamaOnline ? `${t('Online')} · ${status.ollamaModels.length}` : t('Offline')) : '…',
      statusOk: ollamaOnline,
    },
    {
      id: 'opencode' as const,
      title: 'OpenCode',
      subtitle: t('OpenCode Inference API'),
      badge: 'OC',
      color: '#2563eb',
      statusText: status?.hasOpencodeKey ? t('Key saved') : t('No key'),
      statusOk: !!status?.hasOpencodeKey,
    },
    {
      id: 'claude' as const,
      title: 'Claude',
      subtitle: t('Anthropic API'),
      badge: 'CL',
      color: '#d97757',
      statusText: status?.hasClaudeKey ? t('Key saved') : t('No key'),
      statusOk: !!status?.hasClaudeKey,
    },
    {
      id: 'cli' as const,
      title: t('Local CLI'),
      subtitle: t('Claude / Codex (Beta)'),
      badge: '>_',
      color: '#0f766e',
      statusText: status
        ? (status.cliDetected?.claude || status.cliDetected?.codex ? t('Detected') : t('Not found'))
        : '…',
      statusOk: !!(status?.cliDetected?.claude || status?.cliDetected?.codex),
    },
    {
      id: 'off' as const,
      title: t('Off'),
      subtitle: t('Disable AI features'),
      badge: '—',
      color: '#64748b',
      statusText: t('Disabled'),
      statusOk: false,
    },
  ]

  return (
    <>
      <div className="mb-6">
        <div className="mb-1 px-0.5 text-[13.5px] font-semibold text-fg">{t('AI engine')}</div>
        <div className="mb-2.5 px-0.5 text-[12.5px] leading-relaxed text-muted">
          {t('Summaries, reply drafting, translations, quick replies and questions about your mail.')}
        </div>
        <div className="grid grid-cols-3 gap-2.5 max-lg:grid-cols-2 max-sm:grid-cols-1">
          {providerCards.map((p) => {
            const active = s.ai.provider === p.id
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => ai({ provider: p.id })}
                className={cx(
                  'flex flex-col items-start gap-2 rounded-2xl border p-3.5 text-left transition-all',
                  active ? 'border-accent bg-accent-soft/60 shadow-sm' : 'border-line bg-surface hover:bg-hover/60',
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-[12px] font-bold text-white shadow-sm"
                    style={{ background: p.color }}
                  >
                    {p.badge}
                  </span>
                  <span
                    className={cx(
                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-medium',
                      p.statusOk ? 'bg-success/15 text-success' : 'bg-surface-2 text-faint',
                    )}
                  >
                    {p.statusOk && <span className="h-1.5 w-1.5 rounded-full bg-success" />}
                    {p.statusText}
                  </span>
                </div>
                <div>
                  <div className="text-[13.5px] font-semibold text-fg">{p.title}</div>
                  <div className="text-[11.5px] text-muted">{p.subtitle}</div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      {s.ai.provider === 'ollama' && (
        <Section title={t('Ollama (local)')}>
          <Field label={t('Ollama address')}><input className={inputCls} value={s.ai.ollamaUrl} onChange={(e) => ai({ ollamaUrl: e.target.value })} /></Field>
          <Field label="Model" hint={status && !status.ollamaModels.length ? t('Ollama is not responding — start it to see the models.') : t('gemma3:12b and qwen3:8b work well, also for Polish.')}>
            <div className="flex gap-2">
              <Select className="flex-1" value={s.ai.ollamaModel} onChange={(v) => ai({ ollamaModel: v })} options={[...(status?.ollamaModels || []).map((m) => ({ value: m.name, label: `${m.name} (${(m.size / 1e9).toFixed(1)} GB)` })), ...(status?.ollamaModels.some((m) => m.name === s.ai.ollamaModel) ? [] : [{ value: s.ai.ollamaModel, label: s.ai.ollamaModel }])]} />
              <IconButton title={t('Refresh list')} onClick={() => void load()}><RefreshCw size={14} /></IconButton>
            </div>
          </Field>
        </Section>
      )}

      {s.ai.provider === 'opencode' && (
        <Section
          title="OpenCode (Inference API)"
          hint={t('Your OpenCode API key is stored {where}. Works with OpenCode Inference (opencode.ai/inference/openai/v1) and any OpenAI-compatible OpenCode endpoint.', { where: useStore.getState().secretStore })}
        >
          <Field label={t('API base URL')}>
            <input
              className={inputCls}
              value={s.ai.opencodeUrl || 'https://opencode.ai/inference/openai/v1'}
              onChange={(e) => ai({ opencodeUrl: e.target.value })}
              placeholder="https://opencode.ai/inference/openai/v1"
            />
          </Field>
          <ApiKeyField
            hasKey={!!status?.hasOpencodeKey}
            placeholder="oc_… / sk-…"
            onSave={async (v) => {
              await api.setOpencodeKey(v)
              toast({ level: 'success', message: t('Key saved') })
              await load()
            }}
            onRemove={async () => {
              await api.setOpencodeKey(null)
              toast({ level: 'success', message: t('Key removed') })
              await load()
            }}
          />
          <Field
            label="Model"
            hint={t('Choose from models returned by the OpenCode API or type any model ID below.')}
          >
            <div className="flex flex-col gap-2">
              <div className="flex gap-2">
                <Select
                  className="flex-1"
                  value={s.ai.opencodeModel || 'big-pickle'}
                  onChange={(v) => ai({ opencodeModel: v })}
                  options={[
                    ...(status?.opencodeModels || []).map((m) => ({ value: m.id, label: m.label })),
                    ...((status?.opencodeModels || []).some((m) => m.id === s.ai.opencodeModel)
                      ? []
                      : [{ value: s.ai.opencodeModel || 'big-pickle', label: s.ai.opencodeModel || 'big-pickle' }]),
                  ]}
                />
                <IconButton title={t('Refresh list')} onClick={() => void load()}>
                  <RefreshCw size={14} />
                </IconButton>
              </div>
              <input
                className={inputCls}
                value={s.ai.opencodeModel || ''}
                onChange={(e) => ai({ opencodeModel: e.target.value })}
                placeholder={t('Custom model ID (e.g. big-pickle, gpt-5.2, claude-sonnet-4-5)')}
              />
            </div>
          </Field>
        </Section>
      )}

      {s.ai.provider === 'claude' && (
        <Section title="Claude (Anthropic API)" hint={t('The key from console.anthropic.com is stored {where}. Email content is then sent to the Anthropic API.', { where: useStore.getState().secretStore })}>
          <ApiKeyField
            hasKey={!!status?.hasClaudeKey}
            placeholder="sk-ant-…"
            onSave={async (v) => {
              await api.setClaudeKey(v)
              toast({ level: 'success', message: t('Key saved') })
              await load()
            }}
            onRemove={async () => {
              await api.setClaudeKey(null)
              toast({ level: 'success', message: t('Key removed') })
              await load()
            }}
          />
          <Field label="Model"><Select value={s.ai.claudeModel} onChange={(v) => ai({ claudeModel: v })} options={(status?.claudeModels || []).map((m) => ({ value: m.id, label: m.label }))} /></Field>
        </Section>
      )}

      {s.ai.provider === 'cli' && (
        <Section
          title={t('Local CLI (Experimental)')}
          hint={t('Runs your locally installed official Claude Code or Codex CLI headless in an empty temp folder with tools disabled. Slower than an API (~2–4 s startup) and subject to your CLI provider’s terms of service.')}
        >
          <Field label={t('CLI tool')}>
            <SegmentedControl
              value={s.ai.cliTool || 'claude'}
              onChange={(v) => ai({ cliTool: v })}
              options={[
                {
                  value: 'claude',
                  label: status?.cliDetected?.claude ? 'Claude Code ✓' : 'Claude Code (claude)',
                },
                {
                  value: 'codex',
                  label: status?.cliDetected?.codex ? 'OpenAI Codex ✓' : 'OpenAI Codex (codex)',
                },
              ]}
            />
          </Field>
          <Field
            label={t('Model (optional)')}
            hint={t('Leave empty to use the CLI’s default model (e.g. sonnet, haiku, o4-mini).')}
          >
            <input
              className={inputCls}
              value={s.ai.cliModel || ''}
              onChange={(e) => ai({ cliModel: e.target.value })}
              placeholder={s.ai.cliTool === 'codex' ? 'o4-mini' : 'sonnet'}
            />
          </Field>
          <Field
            label={t('Binary path (optional)')}
            hint={
              status?.cliDetected?.[s.ai.cliTool || 'claude']
                ? t('Auto-detected: {path}', { path: status.cliDetected[s.ai.cliTool || 'claude']! })
                : t('Not found on PATH — enter the full path to the executable.')
            }
          >
            <div className="flex gap-2">
              <input
                className={cx(inputCls, 'flex-1 font-mono text-[12.5px]')}
                value={s.ai.cliCommand || ''}
                onChange={(e) => ai({ cliCommand: e.target.value })}
                placeholder={status?.cliDetected?.[s.ai.cliTool || 'claude'] || (s.ai.cliTool === 'codex' ? '/opt/homebrew/bin/codex' : '/opt/homebrew/bin/claude')}
              />
              <IconButton title={t('Refresh list')} onClick={() => void load()}>
                <RefreshCw size={14} />
              </IconButton>
            </div>
          </Field>
        </Section>
      )}

      {s.ai.provider !== 'off' && (
        <Section
          title={t('Automatic analysis')}
          hint={t('Emails from these standard contacts or domains are automatically summarized with AI when they arrive and when opened.')}
        >
          <Field
            label={t('Standard contacts (auto-analyze)')}
            hint={t('Add an email address (e.g. boss@company.com) or an entire domain (e.g. @company.com).')}
          >
            <div className="relative">
              <div className="flex gap-2">
                <input
                  className={cx(inputCls, 'flex-1')}
                  value={senderInput}
                  onChange={(e) => setSenderInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addAutoSender(senderInput)
                    }
                  }}
                  placeholder={t('name@company.com or @company.com')}
                />
                <Button size="sm" variant="primary" disabled={!senderInput.trim()} onClick={() => addAutoSender(senderInput)}>
                  <Plus size={14} /> {t('Add')}
                </Button>
              </div>
              {senderSugg.length > 0 && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-line bg-surface py-1" style={{ boxShadow: 'var(--shadow)' }}>
                  {senderSugg.map((c) => (
                    <button
                      key={c.email}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        addAutoSender(c.email)
                      }}
                      className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[12.5px] hover:bg-hover"
                    >
                      <span className="truncate font-medium text-fg">{c.name || c.email}</span>
                      {c.name && <span className="truncate text-[11.5px] text-muted">{c.email}</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {(s.ai.autoAnalyzeSenders || []).length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {(s.ai.autoAnalyzeSenders || []).map((entry) => (
                  <span
                    key={entry}
                    className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent"
                  >
                    <span>{entry}</span>
                    <button
                      type="button"
                      title={t('Remove')}
                      onClick={() => removeAutoSender(entry)}
                      className="hover:opacity-70"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </Field>
          <Toggle
            checked={!!s.ai.autoExtractTodos}
            onChange={(v) => ai({ autoExtractTodos: v })}
            label={t('Automatically add detected to-dos to the To-Do list')}
            hint={t('When an auto-analyzed email arrives, any action items from its summary are added directly to your Kito To-Do list.')}
          />
        </Section>
      )}

      {s.ai.provider !== 'off' && (
        <Section title={t('Style')}>
          <Field label={t('Reply language')}>
            <Select
              value={s.ai.replyLanguage}
              onChange={(v) => ai({ replyLanguage: v })}
              options={[
                { value: 'auto', label: t('Same as the conversation') },
                { value: 'de', label: t('Always in German') },
                { value: 'en', label: t('Always in English') },
                { value: 'pl', label: t('Always in Polish') },
              ]}
            />
          </Field>
          <Field label={t('About me (persona)')} hint={t('Who you are and how you write — the AI uses this when drafting replies.')}>
            <textarea className={cx(inputCls, 'h-24 py-2')} value={s.ai.persona} placeholder={t('e.g. Anna, owner of a small design studio. I write briefly and to the point, on a first-name basis.')} onChange={(e) => ai({ persona: e.target.value })} />
          </Field>
        </Section>
      )}
    </>
  )
}

function AgentsTab() {
  const { accounts, refreshMeta, toast } = useStore()
  const [cli, setCli] = useState<{ script: string; node: string; packaged: boolean } | null>(null)
  const [skills, setSkills] = useState<{ id: 'claude' | 'codex' | 'antigravity'; name: string; path: string; installed: boolean; detected: boolean }[]>([])
  const [skillBusy, setSkillBusy] = useState<string | null>(null)
  const [hist, setHist] = useState<Awaited<ReturnType<typeof api.history>>>([])
  const loadSkills = () => void window.octo.skillsList().then(setSkills).catch(() => setSkills([]))
  useEffect(() => {
    void window.octo.cliPath().then(setCli)
    loadSkills()
    void api.history(40).then((h) => setHist(h.filter((x) => x.actor === 'cli' || x.actor === 'mcp')))
  }, [])
  const kitoCmd = cli ? (cli.packaged ? `"${cli.script}"` : `node "${cli.script}"`) : 'kito'
  const mcpCmd = cli ? `claude mcp add kito --scope user -- ${kitoCmd} mcp` : ''
  const desktopCfg = cli
    ? JSON.stringify(
        {
          mcpServers: {
            kito: cli.packaged
              ? { command: cli.script, args: ['mcp'] }
              : { command: 'node', args: [cli.script, 'mcp'] },
          },
        },
        null,
        2,
      )
    : ''
  const copy = (text: string) =>
    void copyText(text).then(
      () => toast({ level: 'success', message: t('Copied') }),
      () => toast({ level: 'error', message: t('Could not copy') }),
    )
  const toggleSkill = async (s: (typeof skills)[number]) => {
    setSkillBusy(s.id)
    try {
      if (s.installed) {
        await window.octo.skillsRemove(s.id)
        toast({ level: 'info', message: t('Skill removed from {agent}', { agent: s.name }) })
      } else {
        await window.octo.skillsInstall(s.id)
        toast({ level: 'success', message: t('Skill installed for {agent}', { agent: s.name }) })
      }
      loadSkills()
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    setSkillBusy(null)
  }
  return (
    <>
      <Section title={t('AI agent access level')} hint={t('Applies to the `kito` CLI and the MCP server (Claude Code, Claude Desktop). It can only be changed here — an agent cannot raise its own permissions.')}>
        {accounts.map((a) => (
          <div key={a.id} className="flex items-center gap-3 py-1.5">
            <span className="flex-1 text-[13.5px]">{a.email}</span>
            <Select className="w-72" value={a.agent_access} onChange={async (v) => (await api.setAgentAccess(a.id, v), void refreshMeta())} options={ACCESS} />
          </div>
        ))}
      </Section>
      {skills.length > 0 && (
        <Section
          title={t('Agent skills (kito-axi)')}
          hint={t('Install the Kito CLI skill directly into your coding agents so they can read mail, manage drafts and check your calendar using compact TOON output and --confirm safety previews.')}
        >
          {skills.map((s) => {
            const skillBadge =
              s.id === 'claude'
                ? { text: 'C', color: '#d97757' }
                : s.id === 'codex'
                  ? { text: 'CX', color: '#10a37f' }
                  : { text: 'AG', color: '#4285f4' }
            return (
              <div key={s.id} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[12px] font-bold text-white shadow-sm"
                  style={{ background: skillBadge.color }}
                >
                  {skillBadge.text}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[13.5px] font-medium">
                    <span>{s.name}</span>
                    {s.installed && <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">{t('Installed')}</span>}
                  </div>
                  <div className="truncate text-[12px] text-muted">{s.path}</div>
                </div>
                <Button
                  size="sm"
                  variant={s.installed ? 'ghost' : 'primary'}
                  disabled={skillBusy === s.id}
                  onClick={() => void toggleSkill(s)}
                >
                  {skillBusy === s.id && <Spinner />}
                  {s.installed ? t('Remove') : t('Install')}
                </Button>
              </div>
            )
          })}
        </Section>
      )}
      <Section
        title={t('MCP server (Claude Desktop & Claude Code)')}
        hint={t('Claude Desktop has no terminal for CLI skills — connect it via MCP in claude_desktop_config.json. Claude Code can use either the CLI skill above or MCP.')}
      >
        <div className="py-1 text-[12px] font-medium text-muted">{t('Claude Desktop (claude_desktop_config.json)')}</div>
        <div className="flex items-start gap-2 py-1">
          <pre className="selectable flex-1 overflow-x-auto rounded-lg bg-surface-2 px-2.5 py-2 text-[11.5px] leading-relaxed">{desktopCfg}</pre>
          <IconButton title={t('Copy')} onClick={() => copy(desktopCfg)}><Copy size={14} /></IconButton>
        </div>
        <div className="pt-2 text-[12px] font-medium text-muted">{t('Claude Code (optional MCP via terminal)')}</div>
        <div className="flex items-center gap-2 py-1">
          <code className="selectable flex-1 break-all rounded-lg bg-surface-2 px-2 py-1.5 text-[12px]">{mcpCmd}</code>
          <IconButton title={t('Copy')} onClick={() => copy(mcpCmd)}><Copy size={14} /></IconButton>
        </div>
        <div className="py-1 text-[12.5px] text-muted">
          {rich(t('Command line: {cmd}. The CLI also works when the app is closed and prints times in local time with the UTC offset.'), { cmd: <code className="selectable">{kitoCmd} --help</code> })}
        </div>
      </Section>
      <Section title={t('Recent agent activity')}>
        {hist.length === 0 ? <div className="py-2 text-[12.5px] text-muted">{t('None')}</div> : hist.map((h) => (
          <div key={h.id} className="flex gap-3 py-1 text-[12.5px]">
            <span className="w-40 shrink-0 text-muted">{fullDate(h.at)}</span>
            <span className="w-10 shrink-0 font-medium">{h.actor}</span>
            <span className={cx('flex-1 truncate', !h.ok && 'text-danger')}>{h.action} {h.target ? `#${h.target}` : ''} {h.details ? `· ${h.details}` : ''}</span>
          </div>
        ))}
      </Section>
    </>
  )
}

function CalendarsTab() {
  const [st, set] = useSettings()
  const [sources, setSources] = useState<Awaited<ReturnType<typeof api.listCalendarSources>>>([])
  const [openTalkGuest, setOpenTalkGuest] = useState('')
  const [openTalkHost, setOpenTalkHost] = useState('')
  const [savedGuest, setSavedGuest] = useState('')
  const [savedHost, setSavedHost] = useState('')
  const [roomOpen, setRoomOpen] = useState(false)
  const toast = useStore((s) => s.toast)
  const load = async () => setSources(await api.listCalendarSources())
  useEffect(() => {
    void load()
    void api.getOpenTalkConfig().then((cfg) => {
      setOpenTalkGuest(cfg.guestUrl)
      setOpenTalkHost(cfg.hostUrl)
      setSavedGuest(cfg.guestUrl)
      setSavedHost(cfg.hostUrl)
    })
  }, [])
  const saveRoom = async (clear = false) => {
    try {
      const next = await api.setOpenTalkConfig({
        guestUrl: clear ? '' : openTalkGuest.trim(),
        hostUrl: clear ? '' : openTalkHost.trim(),
      })
      setOpenTalkGuest(next.guestUrl)
      setOpenTalkHost(next.hostUrl)
      setSavedGuest(next.guestUrl)
      setSavedHost(next.hostUrl)
      toast({ level: 'success', message: t('Saved') })
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
  }
  const dirtyRoom = openTalkGuest.trim() !== savedGuest || openTalkHost.trim() !== savedHost
  const remVal = st.calendarDefaultReminderMin == null ? 'none' : String(st.calendarDefaultReminderMin)
  return (
    <>
      <Section title={t('Calendar reminders')} hint={t('Applies to new events and synced events that have no reminder of their own (excluding all-day events and read-only ICS feeds).')}>
        <Field label={t('Default event reminder')}>
          <Select
            value={remVal}
            onChange={(v) => set({ calendarDefaultReminderMin: v === 'none' ? null : Number(v) })}
            options={[
              { value: 'none', label: t('Off') },
              { value: '0', label: t('At time of event') },
              { value: '5', label: t('5 minutes before') },
              { value: '10', label: t('10 minutes before') },
              { value: '15', label: t('15 minutes before') },
              { value: '30', label: t('30 minutes before') },
              { value: '60', label: t('1 hour before') },
            ]}
          />
        </Field>
        <Toggle checked={st.calendarNotifications !== false} onChange={(v) => set({ calendarNotifications: v })} label={t('Show notifications for calendar events')} />
      </Section>

      <div className="mb-6">
        <div className="mb-1 px-0.5 text-[13.5px] font-semibold text-fg">{t('Meeting links')}</div>
        <div className="mb-2.5 px-0.5 text-[12.5px] leading-relaxed text-muted">
          {t('Save your personal mailbox.org / OpenTalk room URL to insert it into calendar events with one click. If your room uses a waiting room, also add your normal host link so you enter directly as host.')}
        </div>
        <div className="overflow-hidden rounded-2xl border border-line bg-surface transition-colors">
          <button
            type="button"
            onClick={() => setRoomOpen((v) => !v)}
            className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-hover/60"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[12px] font-bold text-white shadow-sm"
              style={{ background: '#0284c7' }}
            >
              OT
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="text-[13.5px] font-semibold text-fg">mailbox.org (OpenTalk)</span>
                {savedGuest ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
                    <span className="h-1.5 w-1.5 rounded-full bg-success" />
                    {savedHost ? t('Guest + Host') : t('Configured')}
                  </span>
                ) : (
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-faint">
                    {t('Not set')}
                  </span>
                )}
              </div>
              <div className="mt-0.5 truncate text-[12px] text-muted">
                {savedGuest || t('Personal room URL for one-click calendar meetings')}
              </div>
            </div>
            <span className="text-muted">
              {roomOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </span>
          </button>

          {roomOpen && (
            <div className="border-t border-line bg-bg/40 px-4 py-4">
              <Field
                label={t('Guest link (shared in invitations)')}
                hint={t('Inserted into calendar events and sent to invited attendees.')}
              >
                <input
                  className={inputCls}
                  value={openTalkGuest}
                  placeholder="https://meet.mailbox.org/room/…"
                  onChange={(e) => setOpenTalkGuest(e.target.value)}
                />
              </Field>
              <Field
                label={t('Host link (optional — for waiting rooms)')}
                hint={t('Opened when you join your own room from Kito so you enter as host instead of waiting in the lobby.')}
              >
                <input
                  className={inputCls}
                  value={openTalkHost}
                  placeholder="https://meet.mailbox.org/…"
                  onChange={(e) => setOpenTalkHost(e.target.value)}
                />
              </Field>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
                <button
                  type="button"
                  onClick={() => void window.octo.openExternal('https://meet.mailbox.org/')}
                  className="inline-flex items-center gap-1 text-[12px] text-accent hover:underline"
                >
                  meet.mailbox.org
                  <ExternalLink size={12} />
                </button>
                <div className="flex items-center gap-2">
                  {(savedGuest || savedHost) && (
                    <Button size="sm" variant="ghost" onClick={() => void saveRoom(true)}>
                      {t('Clear')}
                    </Button>
                  )}
                  <Button size="sm" variant="primary" disabled={!dirtyRoom} onClick={() => void saveRoom(false)}>
                    {t('Save')}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <Section title={t('Calendar sources')} hint={t('Google Calendar is added automatically for accounts signed in with Google OAuth. Add others (iCloud, Fastmail, Nextcloud, ICS, local) in the Calendar view.')}>
        {sources.map((s) => (
          <div key={s.id} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{s.name} <span className="text-[12px] font-normal text-muted">({s.kind})</span></div>
              <div className="text-[12px] text-muted">{s.last_error ? <span className="text-danger">{s.last_error}</span> : s.last_sync ? t('synced {when}', { when: fullDate(s.last_sync) }) : ''}</div>
            </div>
            <IconButton title={t('Sync')} onClick={() => void api.syncCalendars(s.id).then(load).catch((e) => toast({ level: 'error', message: errorText(e) }))}><RefreshCw size={14} /></IconButton>
            <IconButton danger title={t('Remove')} onClick={async () => window.confirm(t('Remove this calendar source?')) && (await api.removeCalendarSource(s.id), void load())}><Trash2 size={14} /></IconButton>
          </div>
        ))}
        {!sources.length && <div className="py-2 text-[12.5px] text-muted">{t('No calendars.')}</div>}
      </Section>
    </>
  )
}

type ServerStatus =
  | { mode: 'local' }
  | { mode: 'remote'; url: string; deviceId: string; deviceName: string; serverName?: string; online: boolean; devices: { id: string; name: string; createdAt: number; lastSeen: number | null; lastIp: string | null }[] }

function ServerTab() {
  const toast = useStore((s) => s.toast)
  const [st, setSt] = useState<ServerStatus | null>(null)
  const [url, setUrl] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [probe, setProbe] = useState('')
  const [newCode, setNewCode] = useState<{ code: string; expires: number } | null>(null)
  const load = async () => setSt((await window.octo.serverStatus()) as ServerStatus)
  useEffect(() => void load(), [])
  if (!st) return <Spinner />

  if (st.mode === 'local') {
    const check = async () => {
      if (!url.trim()) return
      try {
        const info = await window.octo.serverProbe(url)
        setProbe(`✓ ${t('Found the server “{host}” (version {version})', { host: info.hostname, version: info.version })}`)
      } catch (e) {
        setProbe(`✗ ${errorText(e)}`)
      }
    }
    const connect = async () => {
      if (!window.confirm(t('After connecting, the app restarts and uses the accounts on the home server. Accounts added on this computer stay here, but are not used until you disconnect the server. Continue?'))) return
      setBusy(true)
      try {
        await window.octo.serverConnect(url, code, name)
      } catch (e) {
        toast({ level: 'error', message: errorText(e) })
        setBusy(false)
      }
    }
    return (
      <>
        <Section title={t('Home server')} hint={t('An always-on computer (Raspberry Pi, NAS, old laptop) running Kito. It sends scheduled messages and brings back snoozed messages and reminders even when your computers are off, and all your computers and your phone’s browser see the same accounts.')}>
          <div className="py-2 text-[13px] leading-relaxed">
            <div className="mb-1.5 font-medium">{t('1. On the server, run:')}</div>
            <div className="flex items-center gap-2">
              <code className="selectable flex-1 rounded-lg bg-surface-2 px-3 py-2 text-[12.5px]">kito serve</code>
              <IconButton
                title={t('Copy')}
                onClick={() =>
                  void copyText('kito serve').then(
                    () => toast({ level: 'success', message: t('Copied') }),
                    () => toast({ level: 'error', message: t('Could not copy') }),
                  )
                }
              >
                <Copy size={14} />
              </IconButton>
            </div>
            <div className="mt-1.5 text-[12px] text-muted">
              {rich(t('It prints the address (e.g. {example}) and a pairing code. Installing on a Raspberry Pi: README, section “Home server”.'), { example: <code>http://192.168.1.50:8787</code> })}
            </div>
            <div className="mb-1 mt-4 font-medium">{t('2. Connect this app:')}</div>
          </div>
          <div className="grid grid-cols-2 max-md:grid-cols-1 gap-x-4">
            <Field label={t('Server address')}>
              <input className={inputCls} placeholder={t('e.g. 192.168.1.50 or raspberrypi.local')} value={url} onChange={(e) => (setUrl(e.target.value), setProbe(''))} onBlur={() => void check()} />
            </Field>
            <Field label={t('Pairing code')}>
              <input className={cx(inputCls, 'uppercase tracking-widest')} placeholder="XXXX-XXXX" maxLength={9} value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
          </div>
          <Field label={t('Name of this device')}>
            <input className={inputCls} placeholder={t('e.g. Anna’s laptop')} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
            <div className={cx('text-[12.5px]', probe ? (probe.startsWith('✓') ? 'text-success' : 'text-danger') : 'text-muted')}>
              {probe}
            </div>
            <Button variant="primary" size="sm" disabled={busy || !url.trim() || code.replace(/[^A-Za-z0-9]/g, '').length < 8} onClick={() => void connect()}>
              {busy && <Spinner />} {t('Connect to server')}
            </Button>
          </div>
        </Section>
        <Section title={t('Security')}>
          <div className="py-2 text-[12.5px] leading-relaxed text-muted">
            {t('Each device gets its own key, which you can revoke at any time. The server stores your mailbox passwords, so keep it on your home network. For access from outside your home, use a VPN (e.g. Tailscale) rather than port forwarding on your router.')}
          </div>
        </Section>
      </>
    )
  }

  const host = (() => {
    try {
      return new URL(st.url).hostname
    } catch {
      return t('server')
    }
  })()
  return (
    <>
      <Section title={t('Home server')}>
        <div className="flex items-center gap-3 py-2">
          <span className={cx('h-2.5 w-2.5 rounded-full', st.online ? 'bg-success' : 'bg-danger')} />
          <div className="min-w-0 flex-1">
            <div className="font-medium">
              {st.serverName || t('Server')} <span className="font-normal text-muted">{st.url}</span>
            </div>
            <div className="text-[12px] text-muted">
              {st.online ? t('Connected') : t('Not connected — the app keeps retrying')} · {t('this device: {name}', { name: st.deviceName })}
            </div>
          </div>
          <Button
            size="sm"
            variant="danger"
            onClick={async () => {
              if (window.confirm(t('Disconnect this app from the home server? It restarts in local mode (with the accounts added on this computer).'))) await window.octo.serverDisconnect()
            }}
          >
            <Unplug size={14} /> {t('Disconnect')}
          </Button>
        </div>
      </Section>
      <Section title={t('Devices')} hint={t('Computers and browsers that have access to your mail on the server.')}>
        {st.devices.map((d) => (
          <div key={d.id} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
            {/telefon|phone/i.test(d.name) ? <Smartphone size={16} className="text-muted" /> : <Server size={16} className="text-muted" />}
            <div className="min-w-0 flex-1">
              <div className="font-medium">
                {d.name}
                {d.id === st.deviceId && <span className="ml-2 text-[11.5px] font-normal text-accent">{t('this device')}</span>}
              </div>
              <div className="text-[12px] text-muted">
                {t('paired {when}', { when: fullDate(d.createdAt) })} · {t('last seen {when}', { when: d.lastSeen ? fullDate(d.lastSeen) : '—' })}
                {d.lastIp ? ` · ${d.lastIp}` : ''}
              </div>
            </div>
            {d.id !== st.deviceId && (
              <Button size="sm" variant="ghost" onClick={async () => window.confirm(t('Revoke access for the device “{name}”?', { name: d.name })) && (await window.octo.serverRevoke(d.id), void load())}>
                {t('Revoke access')}
              </Button>
            )}
          </div>
        ))}
        <div className="py-2">
          <Button size="sm" onClick={async () => setNewCode(await window.octo.serverNewCode())}>
            <Plus size={14} /> {t('Add device')}
          </Button>
        </div>
        {newCode && (
          <div className="mb-2 rounded-xl bg-accent-soft p-4 text-center">
            <div className="text-[12.5px] text-muted">
              {t('Pairing code (one-time, valid until {time})', { time: new Date(newCode.expires).toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' }) })}
            </div>
            <div className="selectable my-1 font-mono text-[28px] font-semibold tracking-[0.2em] text-accent">{newCode.code}</div>
            <div className="text-[12.5px] text-muted">
              {rich(t('Computer: Settings → Home server. Phone or browser: open {url} and enter the code.'), { url: <b className="selectable">{st.url}</b> })}
            </div>
          </div>
        )}
      </Section>
      <Section title={t('Claude Code with a home server')}>
        <div className="py-2 text-[12.5px] leading-relaxed text-muted">
          {rich(t('The agent connects to the server over SSH, e.g.: {cmd}'), { cmd: <code className="selectable">claude mcp add kito --scope user -- ssh pi@{host} kito mcp</code> })}
        </div>
      </Section>
    </>
  )
}

const MOD = IS_MAC ? '⌘' : 'Ctrl+'

const SHORTCUT_GROUPS: { title: string; items: [string[], string][] }[] = [
  {
    title: t('Navigation'),
    items: [
      [[`${MOD}K`], t('Command palette')],
      [['/', `${MOD}F`], t('Search')],
      [['J', 'K', '↓', '↑'], t('Next / previous conversation')],
      [['G', 'I'], t('Inbox')],
      [['G', 'S'], t('Sent')],
      [['G', 'D'], t('Drafts')],
      [['G', 'P'], t('Pinned')],
      [['G', 'Z'], t('Snoozed')],
      [['G', 'A'], t('Archive')],
      [['G', 'T'], t('Trash')],
      [['G', 'N'], t('New senders')],
      [['G', 'C'], t('Calendar')],
    ],
  },
  {
    title: t('Actions'),
    items: [
      [['E'], t('Done (archive)')],
      [['#', 'Delete'], t('Move to Trash')],
      [['S'], t('Pin / unpin')],
      [['H'], t('Snooze')],
      [['V'], t('Move to folder')],
      [['U'], t('Read / unread')],
      [['M'], t('Mute')],
      [['!'], 'Spam'],
      [['T'], t('Create task or ticket')],
      [['X'], t('Select')],
      [[`${MOD}Z`], t('Undo last action')],
    ],
  },
  {
    title: t('Compose & general'),
    items: [
      [['C', `${MOD}N`], t('New message')],
      [[`${MOD}R`], t('Reply')],
      [['R'], t('Reply to all')],
      [['F'], t('Forward')],
      [[`${MOD}Enter`], t('Send (in the editor)')],
      [['Esc'], t('Close / deselect')],
    ],
  },
]

function IntegrationsTab() {
  const [list, setList] = useState<TaskIntegrationView[]>([])
  const [tokens, setTokens] = useState<Record<string, string>>({})
  const [expanded, setExpanded] = useState<TaskProvider | null>(null)
  const [busy, setBusy] = useState<TaskProvider | null>(null)
  const toast = useStore((s) => s.toast)

  const load = async () => setList(await api.listTaskIntegrations())
  useEffect(() => {
    void load()
  }, [])

  const updateLocal = (provider: TaskProvider, patch: Partial<TaskIntegrationView>) => {
    setList((prev) => prev.map((x) => (x.provider === provider ? { ...x, ...patch } : x)))
  }

  const save = async (item: TaskIntegrationView, clearToken = false) => {
    setBusy(item.provider)
    try {
      const tokenArg = clearToken ? null : (tokens[item.provider]?.trim() || undefined)
      await api.saveTaskIntegration(
        item.provider,
        {
          enabled: item.enabled,
          listName: item.listName,
          repo: item.repo,
          baseUrl: item.baseUrl,
          email: item.email,
          projectKey: item.projectKey,
          issueType: item.issueType,
          teamKey: item.teamKey,
        },
        tokenArg,
      )
      setTokens((prev) => ({ ...prev, [item.provider]: '' }))
      await load()
      toast({ level: 'success', message: t('Saved') })
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    setBusy(null)
  }

  const metaMap: Record<TaskProvider, { title: string; hint: string; badge: string; color: string; tokenLabel?: string }> = {
    'apple-reminders': {
      title: 'Apple Reminders',
      hint: t('Native macOS Reminders app — works without an API token. Press T on any email to create a reminder.'),
      badge: 'R',
      color: '#3b82f6',
    },
    todoist: {
      title: 'Todoist',
      hint: t('Create tasks in Todoist with a link back to the email.'),
      badge: 'T',
      color: '#e44332',
      tokenLabel: t('API token'),
    },
    github: {
      title: 'GitHub Issues',
      hint: t('Create GitHub issues in a repository from any email.'),
      badge: 'GH',
      color: '#24292f',
      tokenLabel: t('Personal access token'),
    },
    jira: {
      title: 'Jira Cloud',
      hint: t('Create Jira issues directly from emails using your Atlassian API token.'),
      badge: 'J',
      color: '#2684ff',
      tokenLabel: t('API token'),
    },
    linear: {
      title: 'Linear',
      hint: t('Create Linear issues in a team from any email.'),
      badge: 'L',
      color: '#5e6ad2',
      tokenLabel: t('API key'),
    },
  }

  return (
    <div className="flex flex-col gap-3">
      {list.filter((x) => x.available).map((item) => {
        const meta = metaMap[item.provider]
        const isOpen = expanded === item.provider
        const isReady = item.hasToken && item.enabled
        return (
          <div key={item.provider} className="overflow-hidden rounded-2xl border border-line bg-surface transition-colors">
            <button
              type="button"
              onClick={() => setExpanded(isOpen ? null : item.provider)}
              className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-hover/60"
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[13px] font-bold text-white shadow-sm"
                style={{ background: meta.color }}
              >
                {meta.badge}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-[14px] font-semibold text-fg">{meta.title}</span>
                  {isReady ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
                      <span className="h-1.5 w-1.5 rounded-full bg-success" />
                      {t('Connected')}
                    </span>
                  ) : (
                    <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-faint">
                      {t('Off')}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 truncate text-[12.5px] text-muted">{meta.hint}</div>
              </div>
              <span className="text-muted">
                {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </span>
            </button>

            {isOpen && (
              <div className="border-t border-line bg-bg/40 px-5 py-3.5">
                <div className="mb-2">
                  <Toggle
                    checked={item.enabled}
                    onChange={(v) => updateLocal(item.provider, { enabled: v })}
                    label={t('Enabled')}
                  />
                </div>
                {item.provider === 'apple-reminders' && (
                  <Field label={t('List name (optional)')} hint={t('Leave empty to use your default Reminders list.')}>
                    <input
                      className={inputCls}
                      value={item.listName || ''}
                      placeholder="Reminders"
                      onChange={(e) => updateLocal(item.provider, { listName: e.target.value })}
                    />
                  </Field>
                )}
                {item.provider === 'github' && (
                  <Field label={t('Repository (owner/repo)')}>
                    <input
                      className={inputCls}
                      value={item.repo || ''}
                      placeholder="owner/repo"
                      onChange={(e) => updateLocal(item.provider, { repo: e.target.value })}
                    />
                  </Field>
                )}
                {item.provider === 'jira' && (
                  <div className="grid grid-cols-2 gap-x-3 max-md:grid-cols-1">
                    <Field label={t('Jira URL')}>
                      <input
                        className={inputCls}
                        value={item.baseUrl || ''}
                        placeholder="https://company.atlassian.net"
                        onChange={(e) => updateLocal(item.provider, { baseUrl: e.target.value })}
                      />
                    </Field>
                    <Field label={t('Email address')}>
                      <input
                        className={inputCls}
                        value={item.email || ''}
                        placeholder="you@company.com"
                        onChange={(e) => updateLocal(item.provider, { email: e.target.value })}
                      />
                    </Field>
                    <Field label={t('Project key')}>
                      <input
                        className={inputCls}
                        value={item.projectKey || ''}
                        placeholder="ENG"
                        onChange={(e) => updateLocal(item.provider, { projectKey: e.target.value })}
                      />
                    </Field>
                    <Field label={t('Issue type')}>
                      <input
                        className={inputCls}
                        value={item.issueType || 'Task'}
                        placeholder="Task"
                        onChange={(e) => updateLocal(item.provider, { issueType: e.target.value })}
                      />
                    </Field>
                  </div>
                )}
                {item.provider === 'linear' && (
                  <Field label={t('Team key')}>
                    <input
                      className={inputCls}
                      value={item.teamKey || ''}
                      placeholder="ENG"
                      onChange={(e) => updateLocal(item.provider, { teamKey: e.target.value })}
                    />
                  </Field>
                )}
                {item.provider !== 'apple-reminders' && (
                  <Field
                    label={meta.tokenLabel || t('API token')}
                    hint={item.hasToken ? t('Token stored {where}. Leave empty to keep the current one.', { where: useStore.getState().secretStore }) : undefined}
                  >
                    <input
                      type="password"
                      className={inputCls}
                      value={tokens[item.provider] || ''}
                      placeholder={item.hasToken ? '••••••••••••' : ''}
                      onChange={(e) => setTokens((prev) => ({ ...prev, [item.provider]: e.target.value }))}
                    />
                  </Field>
                )}
                <div className="mt-1 flex items-center gap-2 pt-2">
                  <Button size="sm" variant="primary" disabled={busy === item.provider} onClick={() => void save(item)}>
                    {busy === item.provider && <Spinner className="h-3.5 w-3.5" />} {t('Save')}
                  </Button>
                  {item.provider !== 'apple-reminders' && item.hasToken && (
                    <Button size="sm" variant="ghost" disabled={busy === item.provider} onClick={() => void save(item, true)}>
                      {t('Remove token')}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

function PgpTab() {
  const { accounts, toast } = useStore()
  const [keys, setKeys] = useState<PgpKeyRecord[]>([])
  const [genEmail, setGenEmail] = useState(accounts[0]?.email || '')
  const [genName, setGenName] = useState(accounts[0]?.name || '')
  const [genPass, setGenPass] = useState('')
  const [importText, setImportText] = useState('')
  const [importPass, setImportPass] = useState('')
  const [openCard, setOpenCard] = useState<'gen' | 'imp' | null>(null)
  const [busy, setBusy] = useState<'gen' | 'imp' | null>(null)

  const load = async () => setKeys(await api.listPgpKeys())
  useEffect(() => {
    void load()
  }, [])

  const generate = async () => {
    setBusy('gen')
    try {
      await api.generatePgpKey({ name: genName, email: genEmail, passphrase: genPass || undefined })
      setGenPass('')
      setOpenCard(null)
      await load()
      toast({ level: 'success', message: t('OpenPGP key pair generated') })
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    setBusy(null)
  }

  const doImport = async () => {
    setBusy('imp')
    try {
      await api.importPgpKey(importText, importPass || undefined)
      setImportText('')
      setImportPass('')
      setOpenCard(null)
      await load()
      toast({ level: 'success', message: t('OpenPGP key imported') })
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    setBusy(null)
  }

  const ownKeys = keys.filter((k) => k.hasPrivate)
  const contactKeys = keys.filter((k) => !k.hasPrivate)

  return (
    <>
      <Section
        title={t('Your OpenPGP keys')}
        hint={t('Private keys are stored {where}. Use OpenPGP to sign and encrypt mail directly in the composer (compatible with GPG, Thunderbird, and other OpenPGP clients).', { where: useStore.getState().secretStore })}
      >
        {ownKeys.length === 0 ? (
          <div className="py-2 text-[12.5px] text-muted">{t('No personal OpenPGP key yet. Generate a new key pair or import an existing one below.')}</div>
        ) : (
          ownKeys.map((k) => (
            <div key={k.fingerprint} className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
              <KeyRound size={16} className="shrink-0 text-success" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{k.name} {k.emails[0] && <span className="font-normal text-muted">&lt;{k.emails[0]}&gt;</span>}</div>
                <div className="truncate font-mono text-[11.5px] text-faint">{k.fingerprint.match(/.{1,4}/g)?.join(' ')}</div>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => void copyText(k.publicKey).then(() => toast({ level: 'success', message: t('Public key copied') }))}
              >
                <Copy size={13} /> {t('Copy public key')}
              </Button>
              <IconButton
                danger
                title={t('Delete')}
                onClick={async () => {
                  if (window.confirm(t('Delete this OpenPGP key?'))) {
                    await api.deletePgpKey(k.fingerprint)
                    void load()
                  }
                }}
              >
                <Trash2 size={14} />
              </IconButton>
            </div>
          ))
        )}
      </Section>

      <div className="mb-6 flex flex-col gap-2.5">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <button
            type="button"
            onClick={() => setOpenCard(openCard === 'gen' ? null : 'gen')}
            className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-hover/60"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <KeyRound size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-fg">{t('Generate new key pair')}</div>
              <div className="mt-0.5 truncate text-[12px] text-muted">{t('Creates a modern Curve25519 OpenPGP key pair locally.')}</div>
            </div>
            <span className="text-muted">
              {openCard === 'gen' ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </span>
          </button>
          {openCard === 'gen' && (
            <div className="border-t border-line bg-bg/40 px-4 py-4">
              <div className="grid grid-cols-2 gap-x-3 max-md:grid-cols-1">
                <Field label={t('Email address')}>
                  {accounts.length > 0 ? (
                    <Select
                      value={genEmail}
                      onChange={(v) => {
                        setGenEmail(v)
                        const acc = accounts.find((a) => a.email === v)
                        if (acc?.name) {
                          setGenName(acc.name)
                        }
                      }}
                      options={accounts.map((a) => ({ value: a.email, label: a.email }))}
                    />
                  ) : (
                    <input className={inputCls} value={genEmail} onChange={(e) => setGenEmail(e.target.value)} />
                  )}
                </Field>
                <Field label={t('Name')}>
                  <input className={inputCls} value={genName} onChange={(e) => setGenName(e.target.value)} />
                </Field>
              </div>
              <Field label={t('Passphrase (optional)')}>
                <input type="password" className={inputCls} value={genPass} onChange={(e) => setGenPass(e.target.value)} />
              </Field>
              <div className="mt-3 flex justify-end border-t border-line/70 pt-3">
                <Button size="sm" variant="primary" disabled={busy === 'gen' || !genEmail.trim()} onClick={() => void generate()}>
                  {busy === 'gen' ? <Spinner className="h-3.5 w-3.5" /> : <KeyRound size={14} />} {t('Generate key pair')}
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="overflow-hidden rounded-2xl border border-line bg-surface">
          <button
            type="button"
            onClick={() => setOpenCard(openCard === 'imp' ? null : 'imp')}
            className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-hover/60"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted">
              <Lock size={16} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-fg">{t('Import key')}</div>
              <div className="mt-0.5 truncate text-[12px] text-muted">{t('Paste an ASCII-armored PGP public key (for a contact) or private key (for your own account).')}</div>
            </div>
            <span className="text-muted">
              {openCard === 'imp' ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </span>
          </button>
          {openCard === 'imp' && (
            <div className="border-t border-line bg-bg/40 px-4 py-4">
              <Field label={t('Armored PGP key block')}>
                <textarea
                  className={cx(inputCls, 'h-28 resize-y py-2 font-mono text-[11.5px] leading-snug')}
                  value={importText}
                  placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----"
                  onChange={(e) => setImportText(e.target.value)}
                />
              </Field>
              {importText.includes('PRIVATE KEY') && (
                <Field label={t('Passphrase (if protected)')}>
                  <input type="password" className={inputCls} value={importPass} onChange={(e) => setImportPass(e.target.value)} />
                </Field>
              )}
              <div className="mt-3 flex justify-end border-t border-line/70 pt-3">
                <Button size="sm" variant="primary" disabled={busy === 'imp' || !importText.trim()} onClick={() => void doImport()}>
                  {busy === 'imp' && <Spinner className="h-3.5 w-3.5" />} {t('Import')}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Section title={t('Contact public keys')} hint={t('Public keys used to encrypt messages to recipients and verify their signatures.')}>
        {contactKeys.length === 0 ? (
          <div className="py-2 text-[12.5px] text-muted">{t('No contact public keys imported yet.')}</div>
        ) : (
          contactKeys.map((k) => (
            <div key={k.fingerprint} className="flex items-center gap-3 border-b border-line py-2 last:border-0">
              <Lock size={15} className="shrink-0 text-muted" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{k.name} {k.emails.length > 0 && <span className="font-normal text-muted">&lt;{k.emails.join(', ')}&gt;</span>}</div>
                <div className="truncate font-mono text-[11.5px] text-faint">{k.fingerprint.match(/.{1,4}/g)?.join(' ')}</div>
              </div>
              <IconButton
                danger
                title={t('Delete')}
                onClick={async () => {
                  if (window.confirm(t('Delete this OpenPGP key?'))) {
                    await api.deletePgpKey(k.fingerprint)
                    void load()
                  }
                }}
              >
                <Trash2 size={14} />
              </IconButton>
            </div>
          ))
        )}
      </Section>
    </>
  )
}

function AboutTab() {
  const [dir, setDir] = useState('')
  const [checking, setChecking] = useState(false)
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null)
  const [updateErr, setUpdateErr] = useState<string | null>(null)

  useEffect(() => void window.octo.dataDir().then(setDir), [])

  const checkUpdates = async () => {
    setChecking(true)
    setUpdateErr(null)
    try {
      const res = (await window.octo.checkForUpdates()) as UpdateCheckResult
      setUpdateInfo(res)
    } catch (e) {
      setUpdateErr(errorText(e))
    } finally {
      setChecking(false)
    }
  }

  return (
    <Section title={`Kito ${APP_VERSION}`}>
      <div className="flex items-center gap-3.5 py-2">
        <img src={logo} alt="Kito" className="h-12 w-12 shrink-0 rounded-2xl" draggable={false} />
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold">Kito {APP_VERSION}</div>
          <div className="mt-0.5 text-[13px] text-muted">{t('A free email client with Smart Inbox, Gatekeeper, AI, a calendar and access for AI agents.')}</div>
        </div>
        <Button size="sm" variant="soft" disabled={checking} onClick={() => void checkUpdates()}>
          <RefreshCw size={13} className={cx(checking && 'animate-spin')} />
          {checking ? t('Checking…') : t('Check for updates')}
        </Button>
      </div>
      {updateErr && (
        <div className="mb-2 rounded-lg border border-danger/25 bg-danger/10 px-3 py-2 text-[12.5px] text-danger">
          {t('Couldn’t check for updates: {error}', { error: updateErr })}
        </div>
      )}
      {updateInfo && !updateInfo.hasUpdate && (
        <div className="mb-2 flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-3 py-2 text-[12.5px] text-success">
          <Check size={14} />
          {t('You’re up to date (v{version}).', { version: updateInfo.current })}
        </div>
      )}
      {updateInfo && updateInfo.hasUpdate && (
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/30 bg-accent-soft/60 px-3 py-2.5 text-[12.5px]">
          <div className="min-w-0">
            <div className="font-semibold text-fg">{t('Kito v{version} is available', { version: updateInfo.latest })}</div>
            <div className="text-[12px] text-muted">{t('Current: v{version}', { version: updateInfo.current })}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="ghost" onClick={() => void window.octo.openExternal(updateInfo.url)}>
              <ExternalLink size={13} />
              {t('Release notes')}
            </Button>
            <Button size="sm" variant="primary" onClick={() => void window.octo.openExternal(updateInfo.downloadUrl || updateInfo.url)}>
              <Download size={13} />
              {t('Download')}
            </Button>
          </div>
        </div>
      )}
      <div className="border-t border-line py-2 text-[12.5px] text-muted">
        {t('Open source (MIT license):')}{' '}
        <button className="text-accent hover:underline" onClick={() => void window.octo.openExternal('https://github.com/ca669/kito')}>github.com/ca669/kito</button>
        {' · '}
        <button className="text-accent hover:underline" onClick={() => void window.octo.openExternal('https://github.com/ca669/kito/issues')}>{t('report a bug')}</button>
      </div>
      <div className="py-1 text-[12.5px] text-muted">{t('App data:')} <button className="text-accent hover:underline" onClick={() => void window.octo.showItem(dir)}>{dir}</button></div>
    </Section>
  )
}

export default function SettingsView() {
  const narrow = useNarrow()
  // on a phone the tab list and the tab content are two screens
  const [picked, setTab] = useState<Tab | null>(narrow ? null : 'general')
  const [filter, setFilter] = useState('')
  const tab = picked ?? (narrow ? null : 'general')
  const setView = useStore((s) => s.setView)
  const q = filter.trim().toLowerCase()
  const activeMeta = ALL_TABS.find((x) => x.id === tab)

  return (
    <div className="flex h-full min-w-0 flex-1 bg-bg">
      <div className={cx('flex w-[244px] shrink-0 flex-col border-r border-line bg-panel', narrow && (tab ? 'hidden' : 'w-full border-r-0'))}>
        <div className="titlebar-drag flex items-center justify-between px-3.5 pb-2 pt-3">
          <div className="text-[15px] font-semibold tracking-tight">{t('Settings')}</div>
          <IconButton title={t('Close')} onClick={() => setView('mail')}><X size={15} /></IconButton>
        </div>
        <div className="px-2.5 pb-2">
          <div className="relative flex items-center">
            <Search size={13.5} className="pointer-events-none absolute left-2.5 text-faint" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder={t('Filter settings…')}
              className="h-8 w-full rounded-lg border border-line bg-surface pl-8 pr-7 text-[12.5px] text-fg placeholder:text-faint focus:border-accent focus:outline-none"
            />
            {filter && (
              <button
                type="button"
                onClick={() => setFilter('')}
                className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded text-faint hover:text-fg"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>
        <nav className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
          {TAB_GROUPS.map((group, gi) => {
            const items = q ? group.items.filter((x) => x.label.toLowerCase().includes(q) || group.title.toLowerCase().includes(q)) : group.items
            if (!items.length) return null
            return (
              <div key={group.title} className={gi === 0 ? 'mt-1' : 'mt-4'}>
                <div className="px-2.5 pb-1 text-[11.5px] font-medium text-faint">{group.title}</div>
                <div className="flex flex-col gap-0.5">
                  {items.map((x) => {
                    const active = tab === x.id
                    return (
                      <button
                        key={x.id}
                        onClick={() => setTab(x.id)}
                        className={cx(
                          'flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[13.5px] transition-colors max-md:h-11 max-md:text-[15px]',
                          active ? 'bg-accent-soft font-medium text-accent' : 'text-fg hover:bg-hover',
                        )}
                      >
                        <span className={cx('flex w-4 justify-center', active ? 'text-accent' : 'text-muted')}>{x.icon}</span>
                        <span className="truncate">{x.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>
      </div>
      <div className={cx('min-w-0 flex-1 overflow-y-auto px-10 py-7 max-md:px-3 max-md:py-3', narrow && !tab && 'hidden')}>
        {narrow && (
          <button className="mb-2 flex h-9 items-center gap-1 text-[14px] text-accent" onClick={() => setTab(null)}>
            <ChevronLeft size={18} /> {t('Settings')}
          </button>
        )}
        <div className="mx-auto max-w-[720px]">
          {activeMeta && (
            <div className="mb-6 flex items-center gap-2.5 border-b border-line pb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">{activeMeta.icon}</span>
              <h1 className="text-[19px] font-semibold tracking-tight text-fg">{activeMeta.label}</h1>
            </div>
          )}
          {tab === 'accounts' && <AccountsTab />}
          {tab === 'general' && <GeneralTab />}
          {tab === 'inbox' && <InboxTab />}
          {tab === 'notifications' && <NotificationsTab />}
          {tab === 'signatures' && <SignaturesTab />}
          {tab === 'templates' && <TemplatesTab />}
          {tab === 'rules' && <RulesTab />}
          {tab === 'pgp' && <PgpTab />}
          {tab === 'ai' && <AiTab />}
          {tab === 'agents' && <AgentsTab />}
          {tab === 'calendars' && <CalendarsTab />}
          {tab === 'integrations' && <IntegrationsTab />}
          {tab === 'server' && <ServerTab />}
          {tab === 'shortcuts' && (
            <>
              {SHORTCUT_GROUPS.map((group) => (
                <Section key={group.title} title={group.title}>
                  {group.items.map(([keys, desc]) => (
                    <div key={desc} className="flex items-center justify-between gap-4 border-b border-line py-2.5 last:border-0">
                      <span className="text-[13px] text-fg">{desc}</span>
                      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                        {keys.map((k) => (
                          <span key={k} className="kbd">{k}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </Section>
              ))}
            </>
          )}
          {tab === 'about' && <AboutTab />}
        </div>
      </div>
    </div>
  )
}
