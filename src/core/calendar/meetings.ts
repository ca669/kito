// One-click meeting link creation for Google Meet, Microsoft Teams, and mailbox.org (OpenTalk).
// Google Meet & Teams use connected OAuth tokens (passing title, description, time and attendees)
// with a graceful browser fallback. mailbox.org / OpenTalk uses a configured personal room URL
// from Settings → Calendars so Kito never creates duplicate events in OpenTalk.
import crypto from 'node:crypto'
import { t } from '../../shared/i18n'
import { isValidHttpUrl, type OpenTalkConfig } from '../../shared/opentalk'
import { get } from '../db'
import { getAccessToken } from '../oauth'
import { getKV, setKV } from '../settings'

export type MeetingProvider = 'google-meet' | 'teams' | 'opentalk'

export interface CreateMeetingInput {
  summary?: string
  description?: string
  attendees?: string[]
  start: number
  end: number
  calendarId?: number
}

export interface CreateMeetingResult {
  provider: MeetingProvider
  url?: string
  fallbackUrl?: string
  needsSetup?: boolean
  note?: string
}

async function createGoogleMeet(input: CreateMeetingInput): Promise<CreateMeetingResult> {
  const acc = get<{ id: number; email: string }>(
    "SELECT id, email FROM accounts WHERE auth = 'oauth-google' ORDER BY id ASC LIMIT 1",
  )
  if (!acc) {
    return {
      provider: 'google-meet',
      fallbackUrl: 'https://meet.google.com/new',
      note: t('Opened Google Meet in your browser — paste the meeting link below.'),
    }
  }
  try {
    const token = await getAccessToken(acc.id)
    const startIso = new Date(input.start).toISOString()
    const endIso = new Date(Math.max(input.end, input.start + 30 * 60_000)).toISOString()
    const body: Record<string, unknown> = {
      summary: input.summary?.trim() || 'Meeting',
      ...(input.description?.trim() ? { description: input.description.trim() } : {}),
      start: { dateTime: startIso },
      end: { dateTime: endIso },
      ...(input.attendees?.length
        ? { attendees: input.attendees.map((email) => ({ email })) }
        : {}),
      conferenceData: {
        createRequest: {
          requestId: crypto.randomUUID(),
          conferenceSolutionKey: { type: 'hangoutsMeet' },
        },
      },
    }
    const r = await fetch(
      'https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=none',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(12_000),
      },
    )
    if (!r.ok) {
      throw new Error(`HTTP ${r.status}`)
    }
    const j = (await r.json()) as {
      id?: string
      hangoutLink?: string
      conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] }
    }
    const url = j.hangoutLink || j.conferenceData?.entryPoints?.find((e) => e.entryPointType === 'video')?.uri
    // Remove temporary placeholder event so Kito's own event save never creates a duplicate
    if (j.id) {
      void fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(j.id)}?sendUpdates=none`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined)
    }
    if (url) {
      return { provider: 'google-meet', url }
    }
  } catch {
    /* fall through to browser fallback */
  }
  return {
    provider: 'google-meet',
    fallbackUrl: 'https://meet.google.com/new',
    note: t('Opened Google Meet in your browser — paste the meeting link below.'),
  }
}

async function createTeamsMeeting(input: CreateMeetingInput): Promise<CreateMeetingResult> {
  const title = input.summary?.trim() || 'Meeting'
  const startIso = new Date(input.start).toISOString()
  const endIso = new Date(Math.max(input.end, input.start + 30 * 60_000)).toISOString()
  const qs = new URLSearchParams({
    subject: title,
    startTime: startIso,
    endTime: endIso,
  })
  if (input.attendees?.length) {
    qs.set('attendees', input.attendees.join(','))
  }
  if (input.description?.trim()) {
    qs.set('content', input.description.trim())
  }
  const fallbackUrl = `https://teams.microsoft.com/l/meeting/new?${qs.toString()}`

  const acc = get<{ id: number; email: string }>(
    "SELECT id, email FROM accounts WHERE auth = 'oauth-microsoft' ORDER BY id ASC LIMIT 1",
  )
  if (!acc) {
    return {
      provider: 'teams',
      fallbackUrl,
      note: t('Opened Microsoft Teams in your browser — paste the meeting link below.'),
    }
  }
  try {
    const token = await getAccessToken(acc.id)
    const body: Record<string, unknown> = {
      subject: title,
      startDateTime: startIso,
      endDateTime: endIso,
      ...(input.attendees?.length
        ? {
            participants: {
              attendees: input.attendees.map((email) => ({ upn: email, role: 'attendee' })),
            },
          }
        : {}),
    }
    const r = await fetch('https://graph.microsoft.com/v1.0/me/onlineMeetings', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    })
    if (r.ok) {
      const j = (await r.json()) as { joinWebUrl?: string; joinUrl?: string }
      const url = j.joinWebUrl || j.joinUrl
      if (url) {
        return { provider: 'teams', url }
      }
    }
  } catch {
    /* fall through to browser fallback */
  }
  return {
    provider: 'teams',
    fallbackUrl,
    note: t('Opened Microsoft Teams in your browser — paste the meeting link below.'),
  }
}

export function getOpenTalkConfig(): OpenTalkConfig {
    const guestUrl = (getKV<string>('meetings.opentalkRoomUrl', '') || '').trim()
    const hostUrl = (getKV<string>('meetings.opentalkHostUrl', '') || '').trim()
    const prompted = Boolean(getKV<boolean>('meetings.opentalkHostPrompted', false))
    return { guestUrl, hostUrl, prompted }
}

export function setOpenTalkConfig(patch: Partial<OpenTalkConfig>): OpenTalkConfig {
    if (patch.guestUrl !== undefined) {
        const next = patch.guestUrl.trim()
        if (next && !isValidHttpUrl(next)) {
            throw new Error(t('Please enter a valid https:// room URL.'))
        }
        setKV('meetings.opentalkRoomUrl', next || null)
    }
    if (patch.hostUrl !== undefined) {
        const next = patch.hostUrl.trim()
        if (next && !isValidHttpUrl(next)) {
            throw new Error(t('Please enter a valid https:// host link URL.'))
        }
        setKV('meetings.opentalkHostUrl', next || null)
        if (next) {
            setKV('meetings.opentalkHostPrompted', true)
        }
    }
    if (patch.prompted !== undefined) {
        setKV('meetings.opentalkHostPrompted', Boolean(patch.prompted))
    }
    return getOpenTalkConfig()
}

async function createOpenTalkMeeting(): Promise<CreateMeetingResult> {
    const { guestUrl } = getOpenTalkConfig()
    if (guestUrl && isValidHttpUrl(guestUrl)) {
        return { provider: 'opentalk', url: guestUrl }
    }
    return {
        provider: 'opentalk',
        needsSetup: true,
        note: t('Set your personal mailbox.org / OpenTalk room URL in Settings → Calendars first.'),
    }
}

export async function createMeetingLink(provider: MeetingProvider, input: CreateMeetingInput): Promise<CreateMeetingResult> {
  if (provider === 'google-meet') {
    return createGoogleMeet(input)
  }
  if (provider === 'teams') {
    return createTeamsMeeting(input)
  }
  return createOpenTalkMeeting()
}
