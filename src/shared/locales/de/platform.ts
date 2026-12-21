// German translations: platform. Keys are the English source strings used with t() / tp().
import type { Dictionary } from '../../i18n'

export default {
  strings: {
    // src/main/index.ts — window, context menu, notifications, tray
    'Octopus Mail — DEMO (test profile)': 'Octopus Mail — DEMO (Testprofil)',
    'Add to dictionary': 'Zum Wörterbuch hinzufügen',
    'Copy link': 'Link kopieren',
    Cut: 'Ausschneiden',
    Copy: 'Kopieren',
    Paste: 'Einfügen',
    'Paste as plain text': 'Als unformatierten Text einfügen',
    'Octopus Mail — home server connected': 'Octopus Mail — Heimserver verbunden',
    'Octopus Mail — no connection to the home server': 'Octopus Mail — keine Verbindung zum Heimserver',
    '⏰ Reminder': '⏰ Erinnerung',
    '(no subject)': '(kein Betreff)',
    Calendar: 'Kalender',
    'Octopus Mail — {n} unread': 'Octopus Mail — {n} ungelesen',
    'The home server has no OAuth Client ID set (Settings → Accounts → OAuth).':
      'Auf dem Heimserver ist keine OAuth-Client-ID festgelegt (Einstellungen → Konten → OAuth).',
    "Couldn't determine the account's email address": 'Die E-Mail-Adresse des Kontos konnte nicht ermittelt werden',
    'The app is not connected to a home server': 'Die App ist nicht mit einem Heimserver verbunden',
    'Open Octopus Mail': 'Octopus Mail öffnen',
    'New message': 'Neue Nachricht',
    'Sync now': 'Jetzt synchronisieren',
    Quit: 'Beenden',

    // src/main/backend.ts and src/server/server.ts — errors
    'Unknown method {method}': 'Unbekannte Methode {method}',
    'Method {method} does not support streaming': 'Methode {method} unterstützt kein Streaming',
    "Can't reach the home server ({url}): {error}": 'Heimserver ({url}) nicht erreichbar: {error}',
    'The home server rejected this device — pair it again (Settings → Home server).':
      'Der Heimserver hat dieses Gerät abgelehnt — kopple es erneut (Einstellungen → Heimserver).',
    "The server didn't return the attachment (HTTP {status})": 'Der Server hat den Anhang nicht zurückgegeben (HTTP {status})',
    'attachment-{id}': 'anhang-{id}',
    "Can't connect to {url}: {error}": 'Verbindung zu {url} fehlgeschlagen: {error}',
    '{url} is not an Octopus Mail server': '{url} ist kein Octopus-Mail-Server',
    'Pairing failed (HTTP {status})': 'Koppeln fehlgeschlagen (HTTP {status})',
    'Request too large': 'Anfrage zu groß',
    'Too many failed attempts — wait 10 minutes': 'Zu viele fehlgeschlagene Versuche — warte 10 Minuten',
    'Invalid or expired pairing code': 'Ungültiger oder abgelaufener Kopplungscode',
    'The web interface is not available in this installation.': 'Die Weboberfläche ist in dieser Installation nicht verfügbar.',
    'Not authorized — pair this device with the server': 'Nicht autorisiert — kopple dieses Gerät mit dem Server',
    'Missing X-Octo header': 'Fehlender X-Octo-Header',
    'Not found': 'Nicht gefunden',
    file: 'Datei',

    // src/server — default device names, sign-in page
    Computer: 'Computer',
    Device: 'Gerät',
    Phone: 'Telefon',
    Browser: 'Browser',
    'Octopus Mail — sign in': 'Octopus Mail — Anmelden',
    'Enter the pairing code from your home server.': 'Gib den Kopplungscode von deinem Heimserver ein.',
    'New code:': 'Neuer Code:',
    Connect: 'Verbinden',
    'Too many attempts — wait 10 minutes.': 'Zu viele Versuche — warte 10 Minuten.',
    'Invalid or expired code.': 'Ungültiger oder abgelaufener Code.',

    // src/shared/when.ts — presets and formatWhen()
    'Later today': 'Später heute',
    'This evening': 'Heute Abend',
    Tomorrow: 'Morgen',
    'Tomorrow evening': 'Morgen Abend',
    'This weekend': 'Dieses Wochenende',
    'Next week': 'Nächste Woche',
    'Later this week': 'Später diese Woche',
    'In a month': 'In einem Monat',
    Someday: 'Irgendwann',
    'today {time}': 'heute {time}',
    'tomorrow {time}': 'morgen {time}',
  },
  plurals: {
    '{n} new message': ['{n} neue Nachricht', '{n} neue Nachrichten', '{n} neue Nachrichten'],
    '{n} unread': ['{n} ungelesen', '{n} ungelesen', '{n} ungelesen'],
  },
} satisfies Dictionary
