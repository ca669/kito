// German translations: calendar. Keys are the English source strings used with t() / tp().
import type { Dictionary } from '../../i18n'

export default {
  strings: {
    // view modes and navigation
    'Agenda': 'Agenda',
    'Agenda (A)': 'Agenda (A)',
    '30 min': '30 Min.',
    Day: 'Tag',
    'Day (D)': 'Tag (D)',
    Week: 'Woche',
    'Week (W)': 'Woche (W)',
    Month: 'Monat',
    'Month (M)': 'Monat (M)',
    Today: 'Heute',
    'Today (T)': 'Heute (T)',
    Tomorrow: 'Morgen',
    'Previous (←)': 'Zurück (←)',
    'Next (→)': 'Weiter (→)',
    'Previous month': 'Vorheriger Monat',
    'Next month': 'Nächster Monat',
    'Hide sidebar': 'Seitenleiste ausblenden',
    'Show sidebar': 'Seitenleiste einblenden',
    'Show this day': 'Diesen Tag anzeigen',
    'Sync calendars': 'Kalender synchronisieren',
    'New event': 'Neuer Termin',
    'New event (N)': 'Neuer Termin (N)',
    Calendar: 'Kalender',

    // event times and grid
    '{from} – {to} · all day': '{from} – {to} · ganztägig',
    '{date} · all day': '{date} · ganztägig',
    'all day': 'ganztägig',
    'from {time}': 'ab {time}',
    'until {time}': 'bis {time}',
    '(no title)': '(kein Titel)',
    '+{n} more': '+{n} weitere',
    'No events': 'Keine Termine',
    'Nothing scheduled in the next 30 days.': 'In den nächsten 30 Tagen ist nichts geplant.',
    'Online meeting': 'Online-Meeting',

    // side panel: calendars
    Calendars: 'Kalender',
    'Add calendar': 'Kalender hinzufügen',
    'Sync error: {error}': 'Synchronisierungsfehler: {error}',
    Options: 'Optionen',
    '{name} (read-only)': '{name} (schreibgeschützt)',
    'No calendars': 'Keine Kalender',
    'Syncing…': 'Synchronisiere…',
    'Sync now': 'Jetzt synchronisieren',
    'Show only this one': 'Nur diesen anzeigen',
    'Remove calendar…': 'Kalender entfernen…',

    // side panel: free slots
    'Find a free slot': 'Freien Termin finden',
    '1 hour': '1 Stunde',
    '1.5 hours': '1,5 Stunden',
    Search: 'Suche',
    'No free slots during working hours (9:00–17:00) in the next 7 days.':
      'Keine freien Zeiten während der Arbeitszeit (9:00–17:00) in den nächsten 7 Tagen.',
    '{time} — create event': '{time} — Termin erstellen',

    // event details
    Going: 'Zugesagt',
    Declined: 'Abgesagt',
    Maybe: 'Vielleicht',
    'Awaiting response': 'Antwort ausstehend',
    'Response sent to the organizer': 'Antwort an den Organisator gesendet',
    'Email attendees': 'E-Mail an Teilnehmer',
    Delete: 'Löschen',
    Edit: 'Bearbeiten',
    'Recurring event': 'Wiederkehrender Termin',
    Cancelled: 'Abgesagt',
    'Join meeting': 'Meeting beitreten',
    '(read-only)': '(schreibgeschützt)',
    'Organizer:': 'Organisator:',
    You: 'Du',
    'Attendees ({n}) · {yes} yes': 'Teilnehmer ({n}) · {yes} zugesagt',
    '(you)': '(Du)',
    'Going?': 'Teilnehmen?',
    Yes: 'Ja',
    No: 'Nein',

    // event editor
    'Invalid date or time.': 'Ungültiges Datum oder ungültige Uhrzeit.',
    'The event can’t end before it starts.': 'Der Termin kann nicht vor seinem Beginn enden.',
    'Invalid attendee address: {email}': 'Ungültige Teilnehmeradresse: {email}',
    'Event created and invitations sent': 'Termin erstellt und Einladungen gesendet',
    'Event created': 'Termin erstellt',
    'Changes saved': 'Änderungen gespeichert',
    'Edit this occurrence': 'Diesen Termin bearbeiten',
    'Edit the whole series': 'Gesamte Serie bearbeiten',
    'Edit event': 'Termin bearbeiten',
    Cancel: 'Abbrechen',
    Save: 'Speichern',
    Title: 'Titel',
    'Quick add': 'Schnell hinzufügen',
    'Enter → “{title}”, {when}': 'Enter → „{title}“, {when}',
    'I can’t read a date — try e.g. “tomorrow 10:00”, “fri 14:30”, “20.10 9:15”.':
      'Ich kann kein Datum erkennen — versuche z. B. „morgen 10:00“, „Fr 14:30“, „20.10 9:15“.',
    'e.g. tomorrow 10:00 or “Lunch with Anna fri 13:00”': 'z. B. morgen 10:00 oder „Mittagessen mit Anna Fr 13:00“',
    'No writable calendar — add a calendar.': 'Kein beschreibbarer Kalender — füge einen Kalender hinzu.',
    'All day': 'Ganztägig',
    'Changes apply only to this occurrence — the calendar can’t be changed here.':
      'Änderungen gelten nur für diesen Termin — der Kalender kann hier nicht geändert werden.',
    'Changes apply to the whole series; changing the date or time moves every occurrence.':
      'Änderungen gelten für die gesamte Serie; das Ändern von Datum oder Uhrzeit verschiebt alle Termine.',
    Starts: 'Beginn',
    Ends: 'Ende',
    Location: 'Ort',
    'Address or room': 'Adresse oder Raum',
    'Meeting link': 'Meeting-Link',
    'https://meet.google.com/… or Teams / Zoom': 'https://meet.google.com/… oder Teams / Zoom',
    Attendees: 'Teilnehmer',
    'Email addresses separated by commas — attendees get an invitation by email.':
      'E-Mail-Adressen durch Kommas getrennt — Teilnehmer erhalten eine Einladung per E-Mail.',
    'anna@example.com, john@example.com': 'anna@beispiel.de, max@beispiel.de',
    Description: 'Beschreibung',

    // adding calendar sources
    'ICS subscription': 'ICS-Abonnement',
    Local: 'Lokal',
    'Local calendar added': 'Lokaler Kalender hinzugefügt',
    'Calendar added — syncing': 'Kalender hinzugefügt — synchronisiere',
    Add: 'Hinzufügen',
    Provider: 'Anbieter',
    'Nextcloud / other CalDAV server': 'Nextcloud / anderer CalDAV-Server',
    'Server address': 'Serveradresse',
    'Server address (optional)': 'Serveradresse (optional)',
    'E.g. https://cloud.example.com/remote.php/dav': 'Z. B. https://cloud.beispiel.de/remote.php/dav',
    'Leave empty — the address is set automatically.': 'Leer lassen — die Adresse wird automatisch gesetzt.',
    Username: 'Benutzername',
    'usually your email address': 'meist deine E-Mail-Adresse',
    Password: 'Passwort',
    'App password': 'App-Passwort',
    'Create an app-specific password at appleid.apple.com → Sign-In and Security.':
      'Erstelle ein anwendungsspezifisches Passwort unter appleid.apple.com → Anmelden und Sicherheit.',
    'Create an app password in Fastmail → Settings → Privacy & Security.':
      'Erstelle ein App-Passwort unter Fastmail → Einstellungen → Datenschutz & Sicherheit.',
    'Use your mailbox.org password (or an app password if 2FA is enabled).':
      'Verwende dein mailbox.org-Passwort (oder ein App-Passwort, wenn 2FA aktiv ist).',
    'The password will be stored {where}, not in the database.':
      'Das Passwort wird {where} gespeichert, nicht in der Datenbank.',
    'Subscription URL': 'Abonnement-URL',
    'An .ics or webcal:// link — e.g. holidays, a class timetable, a team calendar. Subscriptions are read-only.':
      'Ein .ics- oder webcal://-Link — z. B. Feiertage, Stundenplan oder Teamkalender. Abonnements sind schreibgeschützt.',
    'webcal://… or https://….ics': 'webcal://… oder https://….ics',
    'A local calendar is stored only on this computer — it doesn’t sync with any server. Invitations to attendees are still sent by email.':
      'Ein lokaler Kalender wird nur auf diesem Computer gespeichert — er synchronisiert sich mit keinem Server. Einladungen an Teilnehmer werden trotzdem per E-Mail gesendet.',
    'Google account': 'Google-Konto',
    'Calendars of Google accounts signed in with OAuth are usually added automatically.':
      'Kalender von Google-Konten, die über OAuth angemeldet sind, werden normalerweise automatisch hinzugefügt.',
    'Name (optional)': 'Name (optional)',

    // onboarding
    'You don’t have any calendars yet': 'Du hast noch keine Kalender',
    'Google accounts added with OAuth sign-in (Settings → Accounts) get their calendar automatically — events sync on their own. You can also connect another calendar:':
      'Google-Konten, die über OAuth hinzugefügt wurden (Einstellungen → Konten), erhalten ihren Kalender automatisch — Termine synchronisieren sich von selbst. Du kannst auch einen anderen Kalender verbinden:',
    'iCloud, Fastmail, mailbox.org, Nextcloud — username and password':
      'iCloud, Fastmail, mailbox.org, Nextcloud — Benutzername und Passwort',
    'An .ics or webcal:// link (read-only)': 'Ein .ics- oder webcal://-Link (schreibgeschützt)',
    'A calendar only on this computer': 'Ein Kalender nur auf diesem Computer',
    'Connect Google Calendar ({emails})': 'Google Kalender verbinden ({emails})',

    // actions, confirmations and toasts
    'There’s no calendar you can save events to.': 'Es gibt keinen Kalender, in dem Termine gespeichert werden können.',
    'Edit recurring event?': 'Wiederkehrenden Termin bearbeiten?',
    '“{title}” repeats. What do you want to change?': '„{title}“ wiederholt sich. Was möchtest du ändern?',
    Event: 'Termin',
    'Only this occurrence': 'Nur diesen Termin',
    'The whole series': 'Die gesamte Serie',
    'Occurrence deleted': 'Termin gelöscht',
    'Event deleted': 'Termin gelöscht',
    'Attendees will get a cancellation by email.': 'Teilnehmer erhalten eine Absage per E-Mail.',
    'Delete recurring event?': 'Wiederkehrenden Termin löschen?',
    '“{title}” repeats. What do you want to delete?': '„{title}“ wiederholt sich. Was möchtest du löschen?',
    'Delete event?': 'Termin löschen?',
    '“{title}” will be deleted from the calendar “{calendar}”.': '„{title}“ wird aus dem Kalender „{calendar}“ gelöscht.',
    'Couldn’t sync: {list}': 'Synchronisierung fehlgeschlagen: {list}',
    'Calendars synced': 'Kalender synchronisiert',
    'Remove calendar?': 'Kalender entfernen?',
    '“{name}” will be removed from Octopus Mail together with its locally saved events.':
      '„{name}“ wird zusammen mit seinen lokal gespeicherten Terminen aus Octopus Mail entfernt.',
    'The local calendar’s events will be lost.': 'Die Termine des lokalen Kalenders gehen verloren.',
    'Data on the server stays unchanged.': 'Die Daten auf dem Server bleiben unverändert.',
    Remove: 'Entfernen',
    'Calendar removed': 'Kalender entfernt',
  },
  plurals: {},
} satisfies Dictionary
