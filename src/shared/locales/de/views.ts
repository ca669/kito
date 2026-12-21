// German translations: views. Keys are the English source strings used with t() / tp().
import type { Dictionary } from '../../i18n'

export default {
  strings: {
    // lib/format.ts (dates)
    yesterday: 'gestern',
    'Sun Mon Tue Wed Thu Fri Sat': 'So Mo Di Mi Do Fr Sa',
    Today: 'Heute',
    Yesterday: 'Gestern',
    'This week': 'Diese Woche',
    'This month': 'Diesen Monat',
    'Clipboard unavailable': 'Zwischenablage nicht verfügbar',

    // lib/store.ts
    'in the system password store': 'im Passwortspeicher des Systems',
    'All done': 'Erledigt',
    'Snooze set': 'Zurückgestellt',
    'Reminder set': 'Erinnerung gesetzt',
    Moved: 'Verschoben',
    'Category changed': 'Kategorie geändert',
    Undone: 'Rückgängig gemacht',
    'This can no longer be undone': 'Kann nicht mehr rückgängig gemacht werden',

    // lib/web-bridge.ts
    'Session expired': 'Sitzung abgelaufen',
    'Signing in with Google/Microsoft is available in the desktop app. In the browser, use an app password.':
      'Die Anmeldung mit Google/Microsoft ist in der Desktop-App verfügbar. Verwende im Browser ein App-Passwort.',
    '(home server)': '(Heimserver)',
    'Not available in the browser': 'Im Browser nicht verfügbar',

    // views/AskView.tsx
    'Which invoices did I get this month, and for how much?':
      'Welche Rechnungen habe ich diesen Monat bekommen und über welche Beträge?',
    "What did I promise to reply to but haven't yet?":
      'Worauf habe ich versprochen zu antworten, es aber noch nicht getan?',
    'When is the deadline for the project Sebastian wrote about?':
      'Wann ist die Frist für das Projekt, über das Sebastian geschrieben hat?',
    'Summarize the most important messages from developers in the last week':
      'Fasse die wichtigsten Nachrichten der Entwickler aus der letzten Woche zusammen',
    'Ask AI about your mail': 'KI zu deinen E-Mails fragen',
    'Ollama ({model}) — local': 'Ollama ({model}) — lokal',
    'AI off': 'KI aus',
    Close: 'Schließen',
    'What do you want to ask your mail?': 'Was möchtest du dein Postfach fragen?',
    'Answers are based on your messages, with sources [#ID].':
      'Antworten basieren auf deinen Nachrichten, mit Quellen [#ID].',
    'Searching your mail…': 'Durchsuche deine Mails…',
    'E.g. how much did I pay for hosting this year?': 'Z. B. wie viel habe ich dieses Jahr für Hosting bezahlt?',

    // views/AccountWizard.tsx
    'Other (IMAP)': 'Andere (IMAP)',
    'Google sign-in needs your own “OAuth Client ID” (free): Google Cloud Console → APIs & Services → Credentials →':
      'Für die Google-Anmeldung brauchst du eine eigene „OAuth Client ID“ (kostenlos): Google Cloud Console → APIs & Services → Credentials →',
    '→ type': '→ Typ',
    '. Enable Gmail API, Google Calendar API and People API, and add your address as a “Test user”.':
      '. Aktiviere die Gmail API, Google Calendar API und People API und füge deine Adresse als „Test user“ hinzu.',
    'Microsoft sign-in needs an “Application (client) ID” from Azure Portal → App registrations → New registration (personal and work accounts), platform':
      'Für die Microsoft-Anmeldung brauchst du eine „Application (client) ID“ aus dem Azure Portal → App registrations → New registration (persönliche und geschäftliche Konten), Plattform',
    'with the redirect URI': 'mit der Umleitungs-URI',
    'open console': 'Konsole öffnen',
    'OAuth settings saved': 'OAuth-Einstellungen gespeichert',
    Save: 'Speichern',
    'Enter your address first so the server settings can be detected':
      'Gib zuerst deine Adresse ein, damit die Servereinstellungen erkannt werden können',
    'Added {email} — first sync in progress': '{email} hinzugefügt — erste Synchronisierung läuft',
    'Finish signing in in your browser…': 'Schließe die Anmeldung im Browser ab…',
    'Added {email}': '{email} hinzugefügt',
    'Welcome to Octopus Mail': 'Willkommen bei Octopus Mail',
    'Free email with Smart Inbox, AI and a calendar. Everything stays on this computer, and passwords are kept {secretStore}.':
      'Kostenlose E-Mail mit Smart Inbox, KI und Kalender. Alles bleibt auf diesem Computer, und Passwörter werden {secretStore} gespeichert.',
    'Email address': 'E-Mail-Adresse',
    'you@example.com': 'du@beispiel.de',
    'Your name (sender)': 'Dein Name (Absender)',
    'e.g. John Smith': 'z. B. Max Mustermann',
    'Sign in without a password (OAuth)': 'Ohne Passwort anmelden (OAuth)',
    'Sign in with Google': 'Mit Google anmelden',
    'Sign in with Microsoft': 'Mit Microsoft anmelden',
    '…or use an app password below.': '…oder verwende unten ein App-Passwort.',
    'Password (or app password)': 'Passwort (oder App-Passwort)',
    'Create a Google app password': 'Google-App-Passwort erstellen',
    'Detecting server settings…': 'Servereinstellungen werden erkannt…',
    change: 'ändern',
    'IMAP server': 'IMAP-Server',
    'IMAP over SSL/TLS': 'IMAP über SSL/TLS',
    'SMTP server': 'SMTP-Server',
    'SMTP over SSL (465)': 'SMTP über SSL (465)',
    'off = STARTTLS (587)': 'aus = STARTTLS (587)',
    'Username (if different from the address)': 'Benutzername (falls abweichend von der Adresse)',
    'Days back': 'Tage zurück',
    'Add account': 'Konto hinzufügen',

    // views/ContactsView.tsx
    People: 'Personen',
    Notifications: 'Benachrichtigungen',
    Newsletters: 'Newsletter',
    'Accepted sender': 'Akzeptierter Absender',
    'New sender (not accepted)': 'Neuer Absender (nicht akzeptiert)',
    'Blocked sender': 'Blockierter Absender',
    'added manually': 'manuell hinzugefügt',
    blocked: 'blockiert',
    'Contact saved': 'Kontakt gespeichert',
    'Email address copied': 'E-Mail-Adresse kopiert',
    "Couldn't copy the address": 'Adresse konnte nicht kopiert werden',
    'Copy address': 'Adresse kopieren',
    Write: 'Schreiben',
    'All messages': 'Alle Nachrichten',
    'Sender accepted': 'Absender akzeptiert',
    Accept: 'Akzeptieren',
    'Sender unblocked': 'Absender entblockt',
    Unblock: 'Entblocken',
    'Sender blocked': 'Absender blockiert',
    Block: 'Blockieren',
    Statistics: 'Statistiken',
    'Sent to': 'Gesendet an',
    'Received from': 'Empfangen von',
    'Last contact:': 'Letzter Kontakt:',
    none: 'keiner',
    Sender: 'Absender',
    'Priority sender': 'Prioritätsabsender',
    'Priority removed': 'Priorität entfernt',
    'Priority (VIP)': 'Priorität (VIP)',
    'Their messages go to the top of Smart Inbox.': 'Nachrichten landen ganz oben in der Smart Inbox.',
    Category: 'Kategorie',
    Automatic: 'Automatisch',
    'Contact details': 'Kontaktdaten',
    Cancel: 'Abbrechen',
    'Full name': 'Vollständiger Name',
    Phone: 'Telefon',
    '+1 …': '+49 …',
    Company: 'Unternehmen',
    Notes: 'Notizen',
    'Only visible to you': 'Nur für dich sichtbar',
    'Recent messages': 'Letzte Nachrichten',
    'Show all': 'Alle anzeigen',
    'No messages with this contact in downloaded mail.':
      'Keine Nachrichten mit diesem Kontakt in den heruntergeladenen Mails.',
    'Sent message': 'Gesendet',
    'Received message': 'Empfangen',
    '(no subject)': '(kein Betreff)',
    'No Google accounts signed in with OAuth — add a Google account in Settings → Accounts.':
      'Keine über OAuth angemeldeten Google-Konten — füge ein Google-Konto unter Einstellungen → Konten hinzu.',
    'No contacts were downloaded from Google — check that the account has access to Google Contacts.':
      'Es wurden keine Kontakte von Google heruntergeladen — prüfe, ob das Konto Zugriff auf Google Kontakte hat.',
    Contacts: 'Kontakte',
    'Download the address book from your Google accounts (OAuth)':
      'Adressbuch aus deinen Google-Konten herunterladen (OAuth)',
    'Sync Google contacts': 'Google-Kontakte synchronisieren',
    'Search by name or address…': 'Nach Name oder Adresse suchen…',
    All: 'Alle',
    'Blocked senders': 'Blockierte Absender',
    'Nothing found': 'Nichts gefunden',
    'No one is blocked': 'Niemand ist blockiert',
    'No contacts': 'Keine Kontakte',
    'No contacts match “{query}”.': 'Keine Kontakte passen zu „{query}“.',
    "Blocked senders appear here — their messages don't show up in your inbox.":
      'Blockierte Absender erscheinen hier — ihre Nachrichten tauchen nicht in deinem Posteingang auf.',
    'Contacts are created automatically from your mail. You can also download your address book from Google.':
      'Kontakte werden automatisch aus deinen Mails erstellt. Du kannst auch dein Adressbuch von Google herunterladen.',
    'Select a contact': 'Kontakt auswählen',
    "You'll see contact details, mail statistics and recent messages here.":
      'Hier siehst du Kontaktdaten, Mail-Statistiken und letzte Nachrichten.',
  },
  plurals: {
    'Synced {n} address from Google Contacts': [
      '{n} Adresse aus Google Kontakte synchronisiert',
      '{n} Adressen aus Google Kontakte synchronisiert',
      '{n} Adressen aus Google Kontakte synchronisiert',
    ],
    'Your IMAP and SMTP sign-in is checked before saving. Mail from the last {n} day is downloaded now; older mail loads as you scroll.': [
      'Deine IMAP- und SMTP-Anmeldung wird vor dem Speichern geprüft. Mails vom letzten {n} Tag werden jetzt heruntergeladen; ältere laden beim Scrollen nach.',
      'Deine IMAP- und SMTP-Anmeldung wird vor dem Speichern geprüft. Mails der letzten {n} Tage werden jetzt heruntergeladen; ältere laden beim Scrollen nach.',
      'Deine IMAP- und SMTP-Anmeldung wird vor dem Speichern geprüft. Mails der letzten {n} Tage werden jetzt heruntergeladen; ältere laden beim Scrollen nach.',
    ],
  },
} satisfies Dictionary
