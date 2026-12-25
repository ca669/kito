// Calendar module: sources (Google / CalDAV / ICS / local), sync, queries with recurrence
// expansion, write-through edits with iTIP e-mail invitations, invitations in mail,
// availability and reminders.
export {
  addCalendarSource, type CalendarSourceInfo, type CalendarSourceInput, ensureGoogleCalendarSources, importIcsEvents, listCalendarSources,
  localCalendarName, probeCaldavCalendars, type RemoteCalendarChoice, removeCalendarSource,
} from './sources'
export { syncCalendars } from './calsync'
export { type CalendarOccurrence, getEvent, listCalendars, listEvents, updateCalendar } from './store'
export { createEvent, deleteEvent, rsvpEvent, type RsvpResponse, updateEvent } from './mutations'
export { applyInviteCancel, applyInviteReply, type InviteInfo, inviteInfoFromIcs, inviteSource, parseInvite, rsvpInvite, saveInviteToCalendar } from './invites'
export { type AvailabilityOptions, findAvailability } from './availability'
export { calendarTick, fireDueAlarms, type UpcomingAlarm, upcomingAlarms } from './alarms'
export { type Attendee, expandIcs, extractConferenceUrl, type InviteData, type Occurrence, parseInviteIcs } from './ical'
export { itipTransport } from './itip'
export {
    type AppleCalendarEventRaw, type AppleCalendarImportResult, type AppleCalendarInfo, importAppleCalendar, importRawAppleEvents,
    isAppleCalendarAvailable, listAppleCalendars, readAppleCalendarEvents,
} from './apple'
export {
    createMeetingLink, type CreateMeetingInput, type CreateMeetingResult, getOpenTalkConfig, type MeetingProvider, setOpenTalkConfig,
} from './meetings'
