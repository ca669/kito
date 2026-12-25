import { ExternalLink, Video } from 'lucide-react'
import { useEffect, useState } from 'react'
import { t } from '../../../shared/i18n'
import { isValidHttpUrl, type OpenTalkConfig, shouldPromptOpenTalkHostLink } from '../../../shared/opentalk'
import { api, errorText } from '../lib/api'
import { useStore } from '../lib/store'
import { Button, Field, inputCls, Modal, Spinner } from './ui'

export default function OpenTalkHostModal() {
    const toast = useStore((s) => s.toast)
    const [cfg, setCfg] = useState<OpenTalkConfig | null>(null)
    const [hostUrl, setHostUrl] = useState('')
    const [busy, setBusy] = useState(false)

    useEffect(() => {
        let cancelled = false
        void api
            .getOpenTalkConfig()
            .then((c) => {
                if (cancelled) {
                    return
                }
                if (shouldPromptOpenTalkHostLink(c.guestUrl, c.hostUrl, c.prompted)) {
                    setCfg(c)
                }
            })
            .catch(() => undefined)
        return () => {
            cancelled = true
        }
    }, [])

    if (!cfg) {
        return null
    }

    const skip = async () => {
        setBusy(true)
        try {
            await api.setOpenTalkConfig({ prompted: true })
            setCfg(null)
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        }
        setBusy(false)
    }

    const save = async () => {
        const trimmed = hostUrl.trim()
        if (!isValidHttpUrl(trimmed)) {
            toast({ level: 'error', message: t('Please enter a valid https:// host link URL.') })
            return
        }
        setBusy(true)
        try {
            await api.setOpenTalkConfig({ hostUrl: trimmed, prompted: true })
            toast({ level: 'success', message: t('OpenTalk host link saved') })
            setCfg(null)
        } catch (e) {
            toast({ level: 'error', message: errorText(e) })
        }
        setBusy(false)
    }

    return (
        <Modal
            open
            onClose={() => void skip()}
            width={520}
            title={
                <span className="flex items-center gap-2">
                    <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold text-white"
                        style={{ background: '#0284c7' }}
                    >
                        <Video size={13} />
                    </span>
                    <span>{t('mailbox.org / OpenTalk host link')}</span>
                </span>
            }
            footer={
                <>
                    <button
                        type="button"
                        onClick={() => void window.octo.openExternal('https://meet.mailbox.org/')}
                        className="inline-flex items-center gap-1 text-[12px] text-accent hover:underline"
                    >
                        meet.mailbox.org
                        <ExternalLink size={12} />
                    </button>
                    <span className="flex-1" />
                    <Button variant="ghost" disabled={busy} onClick={() => void skip()}>
                        {t('No waiting room / Skip')}
                    </Button>
                    <Button variant="primary" disabled={busy || !hostUrl.trim()} onClick={() => void save()}>
                        {busy && <Spinner className="h-3.5 w-3.5" />}
                        {t('Save host link')}
                    </Button>
                </>
            }
        >
            <div className="px-5 py-4 text-[13px] leading-relaxed text-fg">
                <p className="text-muted">
                    {t('You already have a mailbox.org / OpenTalk guest link saved. If your room uses a waiting room, add your normal host link below so joining from Kito opens the meeting as host — while invited guests still receive the guest link.')}
                </p>
                <div className="mt-3 rounded-xl border border-line bg-surface-2/60 px-3 py-2">
                    <div className="text-[11px] font-medium uppercase tracking-wide text-faint">
                        {t('Saved guest link (for invitations)')}
                    </div>
                    <div className="mt-0.5 truncate text-[12.5px] text-muted" title={cfg.guestUrl}>
                        {cfg.guestUrl}
                    </div>
                </div>
                <div className="mt-3">
                    <Field
                        label={t('Host link (normal room link)')}
                        hint={t('You can change or remove this anytime in Settings → Calendars.')}
                    >
                        <input
                            autoFocus
                            className={inputCls}
                            value={hostUrl}
                            placeholder="https://meet.mailbox.org/…"
                            onChange={(e) => setHostUrl(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && hostUrl.trim()) {
                                    e.preventDefault()
                                    void save()
                                }
                            }}
                        />
                    </Field>
                </div>
            </div>
        </Modal>
    )
}
