// Pure helpers for mailbox.org / OpenTalk guest vs. host (waiting room) links.

export interface OpenTalkConfig {
    guestUrl: string
    hostUrl: string
    prompted: boolean
}

export function normalizeMeetingUrl(url: string | null | undefined): string {
    const raw = (url || '').trim()
    if (!raw) {
        return ''
    }
    try {
        const u = new URL(raw)
        const host = u.host.toLowerCase()
        const path = u.pathname.replace(/\/+$/, '')
        return `${u.protocol.toLowerCase()}//${host}${path}${u.search}${u.hash}`
    } catch {
        return raw.replace(/\/+$/, '').toLowerCase()
    }
}

export function isValidHttpUrl(url: string | null | undefined): boolean {
    const raw = (url || '').trim()
    return /^https?:\/\/\S+/i.test(raw)
}

/**
 * When joining an event whose conference_url is the user's configured OpenTalk guest link,
 * return the host link (if configured) so the organizer enters directly instead of getting
 * stuck in their own waiting room. Attendees still receive the guest link in invites.
 */
export function resolveOpenTalkJoinUrl(
    conferenceUrl: string | null | undefined,
    guestUrl: string | null | undefined,
    hostUrl: string | null | undefined,
): { url: string; isHost: boolean } {
    const conf = (conferenceUrl || '').trim()
    const host = (hostUrl || '').trim()
    if (!conf) {
        return { url: '', isHost: false }
    }
    if (!isValidHttpUrl(host)) {
        return { url: conf, isHost: false }
    }
    const normGuest = normalizeMeetingUrl(guestUrl)
    if (normGuest && normalizeMeetingUrl(conf) === normGuest) {
        return { url: host, isHost: true }
    }
    return { url: conf, isHost: false }
}

/**
 * Show the one-time post-update dialog for existing users who already saved an OpenTalk
 * guest link before host links existed, and haven't added a host link or dismissed it yet.
 */
export function shouldPromptOpenTalkHostLink(
    guestUrl: string | null | undefined,
    hostUrl: string | null | undefined,
    prompted: boolean,
): boolean {
    if (prompted) {
        return false
    }
    if (!isValidHttpUrl(guestUrl)) {
        return false
    }
    if (isValidHttpUrl(hostUrl)) {
        return false
    }
    return true
}
