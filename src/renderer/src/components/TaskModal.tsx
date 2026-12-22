import { CheckSquare, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { TaskIntegrationView, TaskProvider } from '../../../core/integrations'
import { t } from '../../../shared/i18n'
import { api, errorText } from '../lib/api'
import { useStore } from '../lib/store'
import { Button, cx, Field, inputCls, Modal, Spinner } from './ui'

const PROVIDER_LABELS: Record<TaskProvider, string> = {
  'apple-reminders': 'Apple Reminders',
  todoist: 'Todoist',
  github: 'GitHub Issues',
  jira: 'Jira',
  linear: 'Linear',
}

export default function TaskModal() {
  const { taskFor, setView, toast } = useStore()
  const close = () => useStore.setState({ taskFor: null })
  const [integrations, setIntegrations] = useState<TaskIntegrationView[]>([])
  const [provider, setProvider] = useState<TaskProvider>('apple-reminders')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!taskFor) return
    setTitle(taskFor.subject || t('(no subject)'))
    setDescription([taskFor.from ? `${t('From:')} ${taskFor.from}` : '', taskFor.snippet || ''].filter(Boolean).join('\n\n'))
    setDueDate('')
    void api.listTaskIntegrations().then((list) => {
      setIntegrations(list)
      const preferred = list.find((x) => x.available && x.enabled && x.hasToken) ?? list.find((x) => x.available && x.hasToken) ?? list.find((x) => x.available)
      if (preferred) setProvider(preferred.provider)
    })
  }, [taskFor])

  if (!taskFor) return null

  const active = integrations.find((x) => x.provider === provider)
  const ready = Boolean(active?.available && active?.hasToken)

  const submit = async () => {
    if (!title.trim()) return
    setBusy(true)
    try {
      const res = await api.createTask({
        provider,
        title: title.trim(),
        description: description.trim() || undefined,
        dueDate: dueDate || undefined,
        threadId: taskFor.threadId,
      })
      close()
      toast({
        level: 'success',
        message: res.id
          ? t('Created in {provider}: {id}', { provider: PROVIDER_LABELS[provider], id: res.id })
          : t('Created in {provider}', { provider: PROVIDER_LABELS[provider] }),
        action: res.url
          ? { label: t('Open'), run: () => void window.octo.openExternal(res.url!) }
          : undefined,
      })
    } catch (e) {
      toast({ level: 'error', message: errorText(e) })
    }
    setBusy(false)
  }

  return (
    <Modal
      open
      onClose={close}
      title={t('Create task or ticket')}
      width={520}
      footer={
        <>
          <Button variant="ghost" onClick={close}>{t('Cancel')}</Button>
          <Button variant="primary" disabled={busy || !title.trim() || !ready} onClick={() => void submit()}>
            {busy ? <Spinner className="h-3.5 w-3.5" /> : <CheckSquare size={14} />} {t('Create')}
          </Button>
        </>
      }
    >
      <div className="px-5 py-3" onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && (e.preventDefault(), void submit())}>
        <Field label={t('Destination')}>
          <div className="flex flex-wrap gap-1.5">
            {integrations.filter((x) => x.available).map((x) => {
              const selected = x.provider === provider
              const configured = x.hasToken
              return (
                <button
                  key={x.provider}
                  type="button"
                  onClick={() => setProvider(x.provider)}
                  className={cx(
                    'flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] transition-colors',
                    selected ? 'border-accent bg-accent-soft font-medium text-accent' : 'border-line bg-surface-2 text-fg hover:bg-hover',
                    !configured && !selected && 'opacity-65',
                  )}
                >
                  <span>{PROVIDER_LABELS[x.provider]}</span>
                  {configured && <span className="h-1.5 w-1.5 rounded-full bg-success" />}
                </button>
              )
            })}
          </div>
        </Field>
        {!ready && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-[12.5px] text-warning">
            <span>{t('{provider} is not configured yet.', { provider: PROVIDER_LABELS[provider] })}</span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                close()
                setView('settings')
              }}
            >
              <Settings size={13} /> {t('Settings')}
            </Button>
          </div>
        )}
        <Field label={t('Title')}>
          <input autoFocus className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        {provider !== 'github' && (
          <Field label={t('Due date (optional)')}>
            <input type="date" className={inputCls} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        )}
        <Field label={t('Notes')} hint={t('A deep link back to this email thread is attached automatically.')}>
          <textarea
            className={cx(inputCls, 'h-28 resize-y py-2 leading-snug')}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  )
}
