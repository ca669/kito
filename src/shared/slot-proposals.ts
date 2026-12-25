// Pure formatting helper for inserting selected free calendar slots into an email composer.

export interface TimeSlot {
    start: number
    end: number
}

function escapeHtml(s: string): string {
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
}

/**
 * Format selected time slots as clean bullet-list HTML (and plain text) for email insertion.
 * Slots are sorted chronologically and formatted in the given locale (e.g. "de-DE", "en-US", "pl-PL").
 */
export function formatSlotProposals(
    slots: TimeSlot[],
    opts: { locale: string; intro?: string | null; timeZone?: string } = { locale: 'en-US' },
): { html: string; text: string } {
    const sorted = [...slots].sort((a, b) => a.start - b.start || a.end - b.end)
    if (sorted.length === 0) {
        return { html: '', text: '' }
    }
    const dayFmt = new Intl.DateTimeFormat(opts.locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        ...(opts.timeZone ? { timeZone: opts.timeZone } : {}),
    })
    const timeFmt = new Intl.DateTimeFormat(opts.locale, {
        hour: '2-digit',
        minute: '2-digit',
        ...(opts.timeZone ? { timeZone: opts.timeZone } : {}),
    })
    const lines = sorted.map((s) => `${dayFmt.format(s.start)}, ${timeFmt.format(s.start)}–${timeFmt.format(s.end)}`)
    const intro = opts.intro?.trim() || ''
    const text = (intro ? `${intro}\n` : '') + lines.map((l) => `• ${l}`).join('\n')
    const listHtml = `<ul>${lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`
    const html = intro ? `<p>${escapeHtml(intro)}</p>${listHtml}<p></p>` : `${listHtml}<p></p>`
    return { html, text }
}
