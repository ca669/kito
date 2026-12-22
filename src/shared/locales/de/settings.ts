// German translations: settings. Keys are the English source strings used with t() / tp().
import type { Dictionary } from '../../i18n'

export default {
  strings: {
    // tabs and window
    'Accounts': 'Konten',
    'Appearance & general': 'Darstellung & Allgemein',
    'Inbox & Gatekeeper': 'Posteingang & Gatekeeper',
    'Notifications': 'Benachrichtigungen',
    'Signatures': 'Signaturen',
    'Templates': 'Vorlagen',
    'Rules': 'Regeln',
    'AI agents & CLI': 'KI-Agenten & CLI',
    'Calendars': 'Kalender',
    'Home server': 'Heimserver',
    'Keyboard shortcuts': 'Tastenkürzel',
    'About': 'Über',
    'Settings': 'Einstellungen',
    'Close': 'Schließen',

    // agent access levels
    'No access': 'Kein Zugriff',
    'Read only': 'Nur Lesen',
    'Triage (drafts, actions)': 'Sortieren (Entwürfe, Aktionen)',
    'Send (+ calendar)': 'Senden (+ Kalender)',

    // accounts
    'Mail accounts': 'E-Mail-Konten',
    'Passwords are stored {where}, not in the app database.': 'Passwörter werden {where} gespeichert, nicht in der App-Datenbank.',
    'password': 'Passwort',
    'synced {when}': 'synchronisiert {when}',
    'not synced yet': 'noch nicht synchronisiert',
    'Aliases:': 'Aliasse:',
    'Signature': 'Signatur',
    'No signature': 'Keine Signatur',
    'Edit': 'Bearbeiten',
    'Add account': 'Konto hinzufügen',
    'OAuth sign-in (optional)': 'OAuth-Anmeldung (optional)',
    'Your own Google/Microsoft app IDs for signing in without a password and for Google Calendar access.':
      'Eigene Google-/Microsoft-App-IDs für die Anmeldung ohne Passwort und den Zugriff auf Google Kalender.',
    'Saved': 'Gespeichert',
    'Save': 'Speichern',
    'Account {email}': 'Konto {email}',
    'Remove the account {email} from Kito? Your mail on the server stays untouched.':
      'Konto {email} aus Kito entfernen? Deine E-Mails auf dem Server bleiben unberührt.',
    'Remove account': 'Konto entfernen',
    'Cancel': 'Abbrechen',
    'Sender name': 'Absendername',
    'Mailbox name': 'Postfachname',
    'Shown in the left sidebar (optional).': 'Wird links im Menü angezeigt (optional).',
    'e.g. Personal, Work': 'z. B. Privat, Arbeit',
    'Color': 'Farbe',
    'Custom color (RGB)': 'Eigene Farbe (RGB)',
    'New password (leave empty to keep the current one)': 'Neues Passwort (leer lassen, um das aktuelle zu behalten)',
    'Sync history (days)': 'Synchronisierungszeitraum (Tage)',
    'Smart (people and priority senders)': 'Smart (Personen und wichtige Absender)',
    'All': 'Alle',
    'Off': 'Aus',
    'Add alias (sender address)': 'Alias hinzufügen (Absenderadresse)',
    'e.g. office@yourcompany.com': 'z. B. buero@deinefirma.de',
    'Account enabled': 'Konto aktiviert',
    'A disabled account is not synced.': 'Ein deaktiviertes Konto wird nicht synchronisiert.',
    'Servers': 'Server',
    'IMAP port': 'IMAP-Port',
    'SMTP port': 'SMTP-Port',
    'Username': 'Benutzername',

    // appearance & general
    'Appearance': 'Darstellung',
    'Language': 'Sprache',
    'The window reloads to apply the language.': 'Das Fenster wird neu geladen, um die Sprache anzuwenden.',
    'Automatic (system language)': 'Automatisch (Systemsprache)',
    'Theme': 'Design',
    'Color theme': 'Farbschema',
    'Midnight': 'Mitternacht',
    'Amber': 'Bernstein',
    'Forest': 'Wald',
    'Indigo': 'Indigo',
    'Monochrome': 'Monochrom',
    'Match system': 'Systemeinstellung',
    'Light': 'Hell',
    'Dark': 'Dunkel',
    'List density': 'Listendichte',
    'Comfortable (with preview)': 'Komfortabel (mit Vorschau)',
    'Compact': 'Kompakt',
    'Startup': 'Startverhalten',
    'Launch when Windows starts': 'Beim Windows-Start öffnen',
    'Snoozed messages, reminders and scheduled sends then work without opening the window.':
      'Zurückgestellte Nachrichten, Erinnerungen und geplante Sendungen funktionieren dann auch ohne geöffnetes Fenster.',
    'Closing the window keeps the app running in the tray': 'Beim Schließen des Fensters im Infobereich weiterlaufen',
    'Sending': 'Senden',
    'Default sending account': 'Standard-Sendekonto',
    'Last used': 'Zuletzt verwendet',
    'Undo send window: {n} s': 'Zeitfenster für „Senden rückgängig“: {n} s',
    'Open compose and reply in a dialog': 'Verfassen und Antworten in einem Dialog öffnen',
    'When off, replies and forwards open inline below the conversation.':
      'Wenn deaktiviert, öffnen sich Antworten und Weiterleitungen direkt unter der Unterhaltung.',

    // inbox & gatekeeper
    'Automatically sorts mail into People, Notifications and Newsletters (based on headers, Gmail categories and your choices).':
      'Sortiert E-Mails automatisch in Personen, Benachrichtigungen und Newsletter (basierend auf Headern, Gmail-Kategorien und deiner Auswahl).',
    'Turn on Smart Inbox': 'Smart Inbox aktivieren',
    'Show unified mailbox (All accounts)': 'Globales Postfach (Alle Konten) anzeigen',
    'When off, the sidebar shows only your individual mailboxes.': 'Wenn deaktiviert, zeigt die Seitenleiste nur deine einzelnen Postfächer.',
    'Group notifications into one card': 'Benachrichtigungen in einer Karte bündeln',
    'Group newsletters into one card': 'Newsletter in einer Karte bündeln',
    'Mark as read when opened': 'Beim Öffnen als gelesen markieren',
    'Gatekeeper': 'Gatekeeper',
    'New senders (people who have never received an email from you) wait in a separate section until you accept or block them.':
      'Neue Absender (Personen, denen du noch nie eine E-Mail geschickt hast) warten in einem eigenen Bereich, bis du sie zulässt oder blockierst.',
    'Screen new senders before they reach the Inbox': 'Neue Absender vor dem Posteingang prüfen',
    'Privacy': 'Datenschutz',
    'Remote images in messages': 'Externe Bilder in Nachrichten',
    'Only from people I know': 'Nur von bekannten Personen',
    'Always': 'Immer',
    'Never (ask)': 'Nie (nachfragen)',
    'Block tracking pixels': 'Tracking-Pixel blockieren',
    'Load sender logos': 'Absender-Logos laden',
    'Shows company logos for sender domains (cached locally, skips personal email providers).':
      'Zeigt Firmen-Logos anhand der Absender-Domain (lokal zwischengespeichert, persönliche Mailanbieter werden übersprungen).',
    'Removes the invisible images senders use to check whether you have read their message.':
      'Entfernt unsichtbare Bilder, mit denen Absender prüfen, ob du ihre Nachricht gelesen hast.',
    'Snooze & reminders': 'Zurückstellen & Erinnerungen',
    '“Morning” hour': 'Uhrzeit für „Morgens“',
    '“Evening” hour': 'Uhrzeit für „Abends“',
    'Downloading': 'Herunterladen',
    'Download message content from the last (days)': 'Nachrichteninhalte herunterladen aus den letzten (Tagen)',
    'For full-text search and offline AI. Older content is downloaded when you open a message.':
      'Für Volltextsuche und Offline-KI. Ältere Inhalte werden beim Öffnen einer Nachricht geladen.',

    // notifications
    'System notifications': 'Systembenachrichtigungen',
    'Show notifications for new mail': 'Benachrichtigungen für neue E-Mails anzeigen',
    'Notification sound': 'Benachrichtigungston',
    'Mode per account': 'Modus pro Konto',
    '“Smart” = only messages from people and priority senders, no newsletters or automated mail.':
      '„Smart“ = nur Nachrichten von Personen und wichtigen Absendern, keine Newsletter oder automatisierten E-Mails.',
    'Smart': 'Smart',

    // signatures
    'Choose the default signature for an account in the Accounts tab. You can use plain text or HTML.':
      'Wähle die Standardsignatur für ein Konto im Tab „Konten“. Du kannst Klartext oder HTML verwenden.',
    'Delete this signature?': 'Diese Signatur löschen?',
    'My signature': 'Meine Signatur',
    'New signature': 'Neue Signatur',
    'Name': 'Name',
    'Content (text or HTML)': 'Inhalt (Text oder HTML)',
    'Preview:': 'Vorschau:',

    // templates
    'Type fields to fill in as {field}. Automatic: {auto1}, {auto2}, {auto3}.':
      'Gib auszufüllende Felder als {field} ein. Automatisch: {auto1}, {auto2}, {auto3}.',
    'Field name': 'Feldname',
    'fields: {list}': 'Felder: {list}',
    'Delete this template?': 'Diese Vorlage löschen?',
    'New template': 'Neue Vorlage',
    'Template': 'Vorlage',
    'Subject': 'Betreff',
    'Body': 'Nachricht',
    'Hi {{recipient first name}},\n\nhere is the quote for {{Project}}…':
      'Hallo {{recipient first name}},\n\nhier ist das Angebot für {{Projekt}}…',

    // rules: fields, operators, actions
    'Sender': 'Absender',
    'To': 'An',
    'To or Cc': 'An oder CC',
    'Account': 'Konto',
    'Category': 'Kategorie',
    'Attachment (yes/no)': 'Anhang (yes/no)',
    'Mailing list': 'Mailingliste',
    'contains': 'enthält',
    'does not contain': 'enthält nicht',
    'is exactly': 'ist genau',
    'starts with': 'beginnt mit',
    'ends with': 'endet mit',
    'matches the regular expression': 'entspricht dem regulären Ausdruck',
    'Done (archive)': 'Erledigt (archivieren)',
    'Mark as read': 'Als gelesen markieren',
    'Pin': 'Anpinnen',
    'Move to folder': 'In Ordner verschieben',
    'folder path': 'Ordnerpfad',
    'Add label (Gmail)': 'Label hinzufügen (Gmail)',
    'label': 'Label',
    'Set category': 'Kategorie festlegen',
    'Snooze for N hours': 'Für N Stunden zurückstellen',
    'number of hours': 'Anzahl Stunden',
    'Mute conversation': 'Unterhaltung stummschalten',
    'Set aside': 'Beiseitelegen',
    'No notification': 'Keine Benachrichtigung',
    'Move to Trash': 'In den Papierkorb',
    'Block sender': 'Absender blockieren',

    // rules
    'They run on new messages arriving in the Inbox (e.g. “from invoices@… → label Accounting and done”).':
      'Werden auf neue Nachrichten im Posteingang angewendet (z. B. „von rechnungen@… → Label Buchhaltung und erledigt“).',
    '{field} {op} “{value}”': '{field} {op} „{value}“',
    'and': 'und',
    'or': 'oder',
    'used {n}×': '{n}× verwendet',
    'Apply now': 'Jetzt anwenden',
    'Delete this rule?': 'Diese Regel löschen?',
    'New rule': 'Neue Regel',
    'Rule': 'Regel',
    'Matches {n} of the recent messages in the Inbox': 'Passt auf {n} der letzten Nachrichten im Posteingang',
    'Test': 'Testen',
    'When': 'Wenn',
    'all of the conditions': 'alle Bedingungen',
    'any of the conditions': 'eine der Bedingungen',
    'are met:': 'erfüllt sind:',
    'Condition': 'Bedingung',
    'Then:': 'Dann:',
    'Action': 'Aktion',
    'Stop processing more rules': 'Keine weiteren Regeln ausführen',

    // AI
    'AI engine': 'KI-Engine',
    'Summaries, reply drafting, translations, quick replies and questions about your mail.':
      'Zusammenfassungen, Antwortentwürfe, Übersetzungen, Schnellantworten und Fragen zu deinen E-Mails.',
    'Provider': 'Anbieter',
    'Ollama — local, free, private': 'Ollama — lokal, kostenlos, privat',
    'Claude (Anthropic) — best quality, pay per use': 'Claude (Anthropic) — beste Qualität, nutzungsabhängig bezahlt',
    'Ollama (local)': 'Ollama (lokal)',
    'Ollama address': 'Ollama-Adresse',
    'Ollama is not responding — start it to see the models.': 'Ollama antwortet nicht — starte es, um die Modelle zu sehen.',
    'gemma3:12b and qwen3:8b work well, also for Polish.': 'gemma3:12b und qwen3:8b funktionieren gut, auch auf Deutsch.',
    'Refresh list': 'Liste aktualisieren',
    'The key from console.anthropic.com is stored {where}. Email content is then sent to the Anthropic API.':
      'Der Schlüssel von console.anthropic.com wird {where} gespeichert. E-Mail-Inhalte werden dann an die Anthropic-API gesendet.',
    'API key (saved — enter a new one to change it)': 'API-Schlüssel (gespeichert — neuen eingeben zum Ändern)',
    'API key': 'API-Schlüssel',
    'Key saved': 'Schlüssel gespeichert',
    'Key removed': 'Schlüssel entfernt',
    'Remove': 'Entfernen',
    'Style': 'Stil',
    'Reply language': 'Antwortsprache',
    'Same as the conversation': 'Wie in der Unterhaltung',
    'Always in Polish': 'Immer auf Polnisch',
    'Always in English': 'Immer auf Englisch',
    'About me (persona)': 'Über mich (Persona)',
    'Who you are and how you write — the AI uses this when drafting replies.':
      'Wer du bist und wie du schreibst — die KI nutzt das beim Verfassen von Antworten.',
    'e.g. Anna, owner of a small design studio. I write briefly and to the point, on a first-name basis.':
      'z. B. Anna, Inhaberin eines kleinen Designstudios. Ich schreibe kurz, direkt und per Du.',

    // AI agents & CLI
    'Copied': 'Kopiert',
    'Could not copy': 'Kopieren fehlgeschlagen',
    'AI agent access level': 'Zugriffsstufe für KI-Agenten',
    'Applies to the `octo` CLI and the MCP server (Claude Code, Claude Desktop). It can only be changed here — an agent cannot raise its own permissions.':
      'Gilt für die `octo`-CLI und den MCP-Server (Claude Code, Claude Desktop). Kann nur hier geändert werden — ein Agent kann seine Rechte nicht selbst erweitern.',
    'Connect to Claude Code': 'Mit Claude Code verbinden',
    'MCP server (Claude Desktop & Claude Code)': 'MCP-Server (Claude Desktop & Claude Code)',
    'Claude Desktop has no terminal for CLI skills — connect it via MCP in claude_desktop_config.json. Claude Code can use either the CLI skill above or MCP.':
      'Die Claude Desktop App hat kein Terminal für CLI-Skills — verbinde sie über MCP in der claude_desktop_config.json. Claude Code kann entweder den CLI-Skill oben oder MCP nutzen.',
    'Claude Desktop (claude_desktop_config.json)': 'Claude Desktop App (claude_desktop_config.json)',
    'Claude Code (optional MCP via terminal)': 'Claude Code (optional MCP über Terminal)',
    'Once, in a terminal. Claude can then read and triage your mail and (if you allow it) send mail and manage your calendar.':
      'Einmalig im Terminal. Danach kann Claude deine E-Mails lesen, sortieren und (wenn du es erlaubst) E-Mails senden sowie deinen Kalender verwalten.',
    'Copy': 'Kopieren',
    'Command line: {cmd}. The CLI also works when the app is closed and prints times in local time with the UTC offset.':
      'Kommandozeile: {cmd}. Die CLI funktioniert auch bei geschlossener App und gibt Zeiten in Ortszeit mit UTC-Versatz aus.',
    'Recent agent activity': 'Letzte Agenten-Aktivitäten',
    'Agent skills (kito-axi)': 'Agent-Skills (kito-axi)',
    'Install the Kito CLI skill directly into your coding agents so they can read mail, manage drafts and check your calendar using compact TOON output and --confirm safety previews.':
      'Installiere den Kito-CLI-Skill direkt in deine Coding-Agents, damit sie Mails lesen, Entwürfe verwalten und deinen Kalender mit kompakter TOON-Ausgabe und --confirm-Vorschau nutzen können.',
    'Installed': 'Installiert',
    'Install': 'Installieren',
    'Skill installed for {agent}': 'Skill für {agent} installiert',
    'Skill removed from {agent}': 'Skill aus {agent} entfernt',
    'None': 'Keine',

    // calendars
    'Calendar reminders': 'Kalender-Erinnerungen',
    'Applies to new events and synced events that have no reminder of their own (excluding all-day events and read-only ICS feeds).':
      'Gilt für neue Termine sowie synchronisierte Termine ohne eigene Erinnerung (außer Ganztages-Termine und schreibgeschützte ICS-Abos).',
    'Default event reminder': 'Standard-Erinnerung',
    'Show notifications for calendar events': 'Systembenachrichtigungen für Kalendertermine anzeigen',
    'At time of event': 'Zum Startzeitpunkt',
    '5 minutes before': '5 Minuten vorher',
    '10 minutes before': '10 Minuten vorher',
    '15 minutes before': '15 Minuten vorher',
    '30 minutes before': '30 Minuten vorher',
    '1 hour before': '1 Stunde vorher',
    'Calendar sources': 'Kalenderquellen',
    'Google Calendar is added automatically for accounts signed in with Google OAuth. Add others (iCloud, Fastmail, Nextcloud, ICS, local) in the Calendar view.':
      'Google Kalender wird für Konten mit Google OAuth automatisch hinzugefügt. Weitere (iCloud, Fastmail, Nextcloud, ICS, lokal) fügst du in der Kalenderansicht hinzu.',
    'Sync': 'Synchronisieren',
    'Remove this calendar source?': 'Diese Kalenderquelle entfernen?',
    'No calendars.': 'Keine Kalender.',

    // home server
    'Found the server “{host}” (version {version})': 'Server „{host}“ gefunden (Version {version})',
    'After connecting, the app restarts and uses the accounts on the home server. Accounts added on this computer stay here, but are not used until you disconnect the server. Continue?':
      'Nach dem Verbinden startet die App neu und nutzt die Konten auf dem Heimserver. Konten auf diesem Computer bleiben erhalten, werden aber erst wieder verwendet, wenn du den Server trennst. Fortfahren?',
    'An always-on computer (Raspberry Pi, NAS, old laptop) running Kito. It sends scheduled messages and brings back snoozed messages and reminders even when your computers are off, and all your computers and your phone’s browser see the same accounts.':
      'Ein dauerhaft laufender Rechner (Raspberry Pi, NAS, alter Laptop) mit Kito. Er sendet geplante Nachrichten und holt zurückgestellte Nachrichten sowie Erinnerungen auch dann zurück, wenn deine Computer aus sind, und alle deine Computer sowie dein Smartphone-Browser sehen dieselben Konten.',
    '1. On the server, run:': '1. Auf dem Server ausführen:',
    'It prints the address (e.g. {example}) and a pairing code. Installing on a Raspberry Pi: README, section “Home server”.':
      'Gibt die Adresse (z. B. {example}) und einen Kopplungscode aus. Installation auf einem Raspberry Pi: README, Abschnitt „Home server“.',
    '2. Connect this app:': '2. Diese App verbinden:',
    'Server address': 'Serveradresse',
    'e.g. 192.168.1.50 or raspberrypi.local': 'z. B. 192.168.1.50 oder raspberrypi.local',
    'Pairing code': 'Kopplungscode',
    'Name of this device': 'Name dieses Geräts',
    'e.g. Anna’s laptop': 'z. B. Annas Laptop',
    'Connect to server': 'Mit Server verbinden',
    'Security': 'Sicherheit',
    'Each device gets its own key, which you can revoke at any time. The server stores your mailbox passwords, so keep it on your home network. For access from outside your home, use a VPN (e.g. Tailscale) rather than port forwarding on your router.':
      'Jedes Gerät erhält einen eigenen Schlüssel, den du jederzeit widerrufen kannst. Der Server speichert deine Postfach-Passwörter, betreibe ihn daher in deinem Heimnetzwerk. Nutze für den Zugriff von unterwegs ein VPN (z. B. Tailscale) statt Portweiterleitung am Router.',
    'server': 'Server',
    'Server': 'Server',
    'Connected': 'Verbunden',
    'Not connected — the app keeps retrying': 'Nicht verbunden — die App versucht es weiter',
    'this device: {name}': 'dieses Gerät: {name}',
    'Disconnect this app from the home server? It restarts in local mode (with the accounts added on this computer).':
      'Diese App vom Heimserver trennen? Sie startet im lokalen Modus neu (mit den auf diesem Computer hinzugefügten Konten).',
    'Disconnect': 'Trennen',
    'Devices': 'Geräte',
    'Computers and browsers that have access to your mail on the server.':
      'Computer und Browser mit Zugriff auf deine E-Mails auf dem Server.',
    'this device': 'dieses Gerät',
    'paired {when}': 'gekoppelt {when}',
    'last seen {when}': 'zuletzt gesehen {when}',
    'Revoke access for the device “{name}”?': 'Zugriff für das Gerät „{name}“ widerrufen?',
    'Revoke access': 'Zugriff widerrufen',
    'Add device': 'Gerät hinzufügen',
    'Pairing code (one-time, valid until {time})': 'Kopplungscode (einmalig, gültig bis {time})',
    'Computer: Settings → Home server. Phone or browser: open {url} and enter the code.':
      'Computer: Einstellungen → Heimserver. Smartphone oder Browser: {url} öffnen und den Code eingeben.',
    'Claude Code with a home server': 'Claude Code mit Heimserver',
    'The agent connects to the server over SSH, e.g.: {cmd}': 'Der Agent verbindet sich per SSH mit dem Server, z. B.: {cmd}',

    // keyboard shortcuts
    'New message': 'Neue Nachricht',
    'Command palette': 'Befehlspalette',
    '/ or Ctrl+F': '/ oder Strg+F',
    'Search': 'Suche',
    'Next / previous conversation': 'Nächste / vorherige Unterhaltung',
    'Pin / unpin': 'Anheften / lösen',
    'Snooze': 'Zurückstellen',
    'Read / unread': 'Gelesen / ungelesen',
    'Mute': 'Stummschalten',
    'Reply / reply all / forward': 'Antworten / Allen antworten / Weiterleiten',
    'Select': 'Auswählen',
    'Undo last action': 'Letzte Aktion rückgängig',
    'Send (in the editor)': 'Senden (im Editor)',
    'Close / deselect': 'Schließen / Auswahl aufheben',
    'G then I / S / D / P / Z / A / T / N': 'G dann I / S / D / P / Z / A / T / N',
    'Go to: Inbox / Sent / Drafts / Pinned / Snoozed / Archive / Trash / New senders':
      'Gehe zu: Posteingang / Gesendet / Entwürfe / Angeheftet / Zurückgestellt / Archiv / Papierkorb / Neue Absender',
    'G then C': 'G dann C',
    'Calendar': 'Kalender',

    // about
    'A free email client with Smart Inbox, Gatekeeper, AI, a calendar and access for AI agents.':
      'Ein kostenloser E-Mail-Client mit Smart Inbox, Gatekeeper, KI, Kalender und Zugriff für KI-Agenten.',
    'Open source (MIT license):': 'Open Source (MIT-Lizenz):',
    'report a bug': 'Fehler melden',
    'App data:': 'App-Daten:',
  },
  plurals: {
    'Applied to {n} existing conversation': [
      'Auf {n} bestehende Unterhaltung angewendet',
      'Auf {n} bestehende Unterhaltungen angewendet',
      'Auf {n} bestehende Unterhaltungen angewendet',
    ],
  },
} satisfies Dictionary
