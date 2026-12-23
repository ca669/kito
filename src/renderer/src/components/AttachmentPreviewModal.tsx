import {
    ChevronLeft, ChevronRight, Copy, Download, ExternalLink, FileText, X, ZoomIn, ZoomOut,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import type { AttachmentInfo, AttachmentPreview } from '../../../shared/types'
import { t } from '../../../shared/i18n'
import { api, errorText } from '../lib/api'
import { copyText, fileSize } from '../lib/format'
import { useStore } from '../lib/store'
import { Button, cx, IconButton, Spinner } from './ui'

function base64ToBlobUrl(base64: string, mime: string): string {
    const bin = atob(base64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i)
    }
    return URL.createObjectURL(new Blob([bytes], { type: mime }))
}

export default function AttachmentPreviewModal({
    attachments,
    initialId,
    onClose,
}: {
    attachments: AttachmentInfo[]
    initialId: number | null
    onClose: () => void
}) {
    const toast = useStore((s) => s.toast)
    const [activeId, setActiveId] = useState<number | null>(initialId)
    const [preview, setPreview] = useState<AttachmentPreview | null>(null)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [zoom, setZoom] = useState(1)

    useEffect(() => {
        setActiveId(initialId)
        setZoom(1)
    }, [initialId])

    const idx = useMemo(
        () => (activeId !== null ? attachments.findIndex((a) => a.id === activeId) : -1),
        [attachments, activeId],
    )
    const current = idx >= 0 ? attachments[idx] : null

    useEffect(() => {
        if (activeId === null) {
            setPreview(null)
            setError(null)
            return
        }
        let cancelled = false
        setLoading(true)
        setError(null)
        setPreview(null)
        setZoom(1)
        void api
            .getAttachmentPreview(activeId)
            .then((res) => {
                if (!cancelled) {
                    setPreview(res)
                }
            })
            .catch((e) => {
                if (!cancelled) {
                    setError(errorText(e))
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false)
                }
            })
        return () => {
            cancelled = true
        }
    }, [activeId])

    const dataUrl = useMemo(() => {
        if (!preview?.dataBase64) {
            return null
        }
        if (preview.kind === 'image') {
            return `data:${preview.mime || 'image/png'};base64,${preview.dataBase64}`
        }
        return base64ToBlobUrl(preview.dataBase64, preview.mime || 'application/pdf')
    }, [preview])

    useEffect(() => {
        return () => {
            if (dataUrl && dataUrl.startsWith('blob:')) {
                URL.revokeObjectURL(dataUrl)
            }
        }
    }, [dataUrl])

    useEffect(() => {
        if (activeId === null) {
            return
        }
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                onClose()
            } else if (e.key === 'ArrowLeft' && idx > 0) {
                setActiveId(attachments[idx - 1].id)
            } else if (e.key === 'ArrowRight' && idx >= 0 && idx < attachments.length - 1) {
                setActiveId(attachments[idx + 1].id)
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [activeId, idx, attachments, onClose])

    if (activeId === null || !current) {
        return null
    }

    const canPrev = idx > 0
    const canNext = idx >= 0 && idx < attachments.length - 1

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
            onMouseDown={onClose}
        >
            <div
                className="anim-in flex h-[86vh] w-[960px] max-w-[96vw] flex-col overflow-hidden rounded-2xl border border-line bg-surface"
                style={{ boxShadow: 'var(--shadow)' }}
                onMouseDown={(e) => e.stopPropagation()}
            >
                <div className="flex h-13 shrink-0 items-center gap-2 border-b border-line px-4">
                    <FileText size={16} className="shrink-0 text-muted" />
                    <div className="min-w-0 flex-1">
                        <div className="truncate text-[14px] font-semibold text-fg">{current.filename}</div>
                        <div className="text-[11.5px] text-muted">
                            {fileSize(current.size)} · {current.mime}
                            {attachments.length > 1 && ` · ${idx + 1} / ${attachments.length}`}
                        </div>
                    </div>

                    {attachments.length > 1 && (
                        <div className="mr-1 flex items-center gap-0.5">
                            <IconButton
                                size="sm"
                                title={t('Previous attachment')}
                                disabled={!canPrev}
                                onClick={() => canPrev && setActiveId(attachments[idx - 1].id)}
                            >
                                <ChevronLeft size={15} />
                            </IconButton>
                            <IconButton
                                size="sm"
                                title={t('Next attachment')}
                                disabled={!canNext}
                                onClick={() => canNext && setActiveId(attachments[idx + 1].id)}
                            >
                                <ChevronRight size={15} />
                            </IconButton>
                        </div>
                    )}

                    {preview?.kind === 'image' && (
                        <div className="mr-1 flex items-center gap-0.5">
                            <IconButton
                                size="sm"
                                title={t('Zoom out')}
                                disabled={zoom <= 0.5}
                                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                            >
                                <ZoomOut size={15} />
                            </IconButton>
                            <span className="w-10 text-center text-[11.5px] tabular-nums text-muted">{Math.round(zoom * 100)}%</span>
                            <IconButton
                                size="sm"
                                title={t('Zoom in')}
                                disabled={zoom >= 3}
                                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                            >
                                <ZoomIn size={15} />
                            </IconButton>
                        </div>
                    )}

                    {preview?.kind === 'text' && preview.text !== undefined && (
                        <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                                void copyText(preview.text || '')
                                toast({ level: 'success', message: t('Copied to clipboard') })
                            }}
                        >
                            <Copy size={13} /> {t('Copy')}
                        </Button>
                    )}

                    <Button
                        size="sm"
                        variant="soft"
                        onClick={() => void window.octo.saveAttachment(current.id).catch((e) => toast({ level: 'error', message: errorText(e) }))}
                    >
                        <Download size={13} /> {t('Save as…')}
                    </Button>
                    <IconButton
                        size="sm"
                        title={t('Open externally')}
                        onClick={() => void window.octo.openAttachment(current.id).catch((e) => toast({ level: 'error', message: errorText(e) }))}
                    >
                        <ExternalLink size={15} />
                    </IconButton>
                    <IconButton size="sm" title={t('Close')} onClick={onClose}>
                        <X size={16} />
                    </IconButton>
                </div>

                <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-auto bg-bg p-4">
                    {loading && (
                        <div className="flex items-center gap-2 text-muted">
                            <Spinner /> <span>{t('Loading preview…')}</span>
                        </div>
                    )}

                    {!loading && error && (
                        <div className="flex flex-col items-center gap-3 text-center">
                            <div className="text-[13.5px] text-danger">{error}</div>
                            <Button size="sm" variant="soft" onClick={() => void window.octo.openAttachment(current.id)}>
                                <ExternalLink size={13} /> {t('Open externally')}
                            </Button>
                        </div>
                    )}

                    {!loading && !error && preview?.kind === 'image' && dataUrl && (
                        <div className="flex max-h-full max-w-full items-center justify-center overflow-auto">
                            <img
                                src={dataUrl}
                                alt={preview.filename}
                                style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                                className="max-h-[72vh] max-w-full rounded-lg border border-line bg-surface object-contain transition-transform"
                            />
                        </div>
                    )}

                    {!loading && !error && preview?.kind === 'pdf' && dataUrl && (
                        <iframe
                            src={dataUrl}
                            title={preview.filename}
                            className="h-full w-full rounded-xl border border-line bg-surface"
                        />
                    )}

                    {!loading && !error && preview?.kind === 'text' && (
                        <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-line bg-surface">
                            {preview.truncated && (
                                <div className="border-b border-line bg-warning/10 px-3 py-1.5 text-[12px] text-warning">
                                    {t('Showing the first 512 KB of this file.')}
                                </div>
                            )}
                            <pre className={cx('selectable min-h-0 flex-1 overflow-auto p-4 font-mono text-[12.5px] leading-relaxed text-fg')}>
                                {preview.text}
                            </pre>
                        </div>
                    )}

                    {!loading && !error && preview?.kind === 'unsupported' && (
                        <div className="flex flex-col items-center gap-3 text-center">
                            <FileText size={38} className="text-faint" />
                            <div className="text-[14px] font-medium text-fg">{t('Inline preview is not available for this file type')}</div>
                            <div className="text-[12.5px] text-muted">{current.filename} ({fileSize(current.size)})</div>
                            <div className="flex items-center gap-2 pt-1">
                                <Button size="sm" variant="primary" onClick={() => void window.octo.openAttachment(current.id)}>
                                    <ExternalLink size={13} /> {t('Open externally')}
                                </Button>
                                <Button size="sm" variant="soft" onClick={() => void window.octo.saveAttachment(current.id)}>
                                    <Download size={13} /> {t('Save as…')}
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>,
        document.body,
    )
}
