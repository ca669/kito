// German translations: cli. Keys are the English source strings used with t() / tp().
import type { Dictionary } from '../../i18n'

export default {
  strings: {
    'newsl.': 'Newsl.',
    // ── help (octo help) ──
    'octo {version} — Octopus Mail from the command line (local times with UTC offset)':
      'octo {version} — Octopus Mail auf der Kommandozeile (Ortszeiten mit UTC-Versatz)',
    [`Reading:
  octo accounts                              accounts, agent access levels
  octo folders [account]                     folders with counts
  octo emails [mailbox] [--filter q] [--page N] [--page-size N] [--unread]
       mailbox: Inbox|Sent|Archive|Trash|Spam|pinned|snoozed|aside|reminders|newsenders|
                people|notifications|newsletters|account@x.com|account@x.com:Folder|<smart folder>
  octo search ["topic"] [--filter q] [--in account|account:Folder] [--page N]   (all folders)
  octo thread <ID|tID> [--html]              whole thread with bodies and attachments
  octo attachment <ID> [--save file] [--stream]
  octo contacts [query]  ·  octo templates  ·  octo template <ID|name>`]: `Lesen:
  octo accounts                              Konten, Agenten-Zugriffsstufen
  octo folders [Konto]                       Ordner mit Zählern
  octo emails [Postfach] [--filter q] [--page N] [--page-size N] [--unread]
       Postfach: Inbox|Sent|Archive|Trash|Spam|pinned|snoozed|aside|reminders|newsenders|
                 people|notifications|newsletters|konto@x.de|konto@x.de:Ordner|<intelligenter Ordner>
  octo search ["Thema"] [--filter q] [--in Konto|Konto:Ordner] [--page N]   (alle Ordner)
  octo thread <ID|tID> [--html]              gesamter Thread mit Inhalten und Anhängen
  octo attachment <ID> [--save Datei] [--stream]
  octo contacts [Suche]  ·  octo templates  ·  octo template <ID|Name>`,
    [`Writing and sending (draft IDs never change):
  octo draft --to a@b.com [--cc ..] [--bcc ..] --subject "…" --body "markdown…"
             [--reply-to ID [--reply-all]] [--forward ID] [--account account] [--attach file]
             [--template name --placeholder "Field=value"] [--no-signature] [--edit ID]
  octo draft --delete ID
  octo drafts  ·  octo scheduled
  octo send <ID> [--at "tomorrow 9:00"] [--remind "in 3 days"]   sends and waits for SMTP confirmation
  octo unschedule <ID>                       cancels a scheduled send (back to drafts)`]: `Schreiben und Senden (Entwurfs-IDs ändern sich nie):
  octo draft --to a@b.de [--cc ..] [--bcc ..] --subject "…" --body "markdown…"
             [--reply-to ID [--reply-all]] [--forward ID] [--account Konto] [--attach Datei]
             [--template Name --placeholder "Feld=Wert"] [--no-signature] [--edit ID]
  octo draft --delete ID
  octo drafts  ·  octo scheduled
  octo send <ID> [--at "morgen 9:00"] [--remind "in 3 Tagen"]   sendet und wartet auf SMTP-Bestätigung
  octo unschedule <ID>                       bricht geplanten Versand ab (zurück zu Entwürfen)`,
    [`Organizing (message ID or t<thread ID>, several allowed):
  octo action archive|inbox|trash|delete-forever|spam|not-spam|read|unread|pin|unpin|
              mute|unmute|aside|unaside|priority|unpriority|unsubscribe <ID...>
  octo action snooze <ID...> --until "mon 8:00"   ·  octo action unsnooze <ID...>
  octo action remind <ID...> --at "in 3 days" [--if-no-reply]  ·  octo action unremind <ID...>
  octo action move <ID...> --folder "account@x.com:Folder"  ·  octo action label|unlabel <ID...> --label X
  octo sender accept|block|unblock|vip|unvip <email|@domain...>
  octo sender category <email...> people|notification|newsletter`]: `Organisieren (Nachrichten-ID oder t<Thread-ID>, mehrere möglich):
  octo action archive|inbox|trash|delete-forever|spam|not-spam|read|unread|pin|unpin|
              mute|unmute|aside|unaside|priority|unpriority|unsubscribe <ID...>
  octo action snooze <ID...> --until "Mo 8:00"   ·  octo action unsnooze <ID...>
  octo action remind <ID...> --at "in 3 Tagen" [--if-no-reply]  ·  octo action unremind <ID...>
  octo action move <ID...> --folder "konto@x.de:Ordner"  ·  octo action label|unlabel <ID...> --label X
  octo sender accept|block|unblock|vip|unvip <E-Mail|@Domain...>
  octo sender category <E-Mail...> people|notification|newsletter`,
    [`Calendar:
  octo events [--from "today"] [--to "in 7 days"]  ·  octo availability [--days 5] [--duration 30]
  octo event create --title "…" --start "tomorrow 10:00" [--end "tomorrow 11:00"] [--attendee a@b.com] [--location …]
  octo event delete <ID>  ·  octo invite <message ID>  ·  octo rsvp <message ID> accept|maybe|decline`]: `Kalender:
  octo events [--from "heute"] [--to "in 7 Tagen"]  ·  octo availability [--days 5] [--duration 30]
  octo event create --title "…" --start "morgen 10:00" [--end "morgen 11:00"] [--attendee a@b.de] [--location …]
  octo event delete <ID>  ·  octo invite <Nachrichten-ID>  ·  octo rsvp <Nachrichten-ID> accept|maybe|decline`,
    [`AI (Ollama or Claude, per settings):
  octo ai summarize <ID|tID>  ·  octo ai reply <ID|tID> [--instructions "…"]  ·  octo ai ask "question"`]: `KI (Ollama oder Claude, je nach Einstellung):
  octo ai summarize <ID|tID>  ·  octo ai reply <ID|tID> [--instructions "…"]  ·  octo ai ask "Frage"`,
    [`Other:
  octo status · octo sync [account] · octo history [--limit N] · octo daemon (sync without a window)
  octo serve [--port 8787]   home server (e.g. Raspberry Pi): 24/7 engine + API + web interface
  octo server pair | devices | revoke <ID>    pairing codes and paired devices
  octo mcp   (MCP server on stdio for Claude Code / Claude Desktop)
Global: --json (machine-readable data), --no-sync (don't fetch new mail first)`]: `Sonstiges:
  octo status · octo sync [Konto] · octo history [--limit N] · octo daemon (Sync ohne Fenster)
  octo serve [--port 8787]   Heimserver (z. B. Raspberry Pi): 24/7-Engine + API + Weboberfläche
  octo server pair | devices | revoke <ID>    Kopplungscodes und gekoppelte Geräte
  octo mcp   (MCP-Server über stdio für Claude Code / Claude Desktop)
Global: --json (maschinenlesbare Daten), --no-sync (keine neuen E-Mails vorher abrufen)`,

    // ── errors and messages ──
    'Could not understand the date for {label}: "{input}". Examples: "tomorrow 9:00", "fri 14:30", "in 2 hours", "2026-10-20 09:15".':
      'Datum für {label} nicht erkannt: „{input}“. Beispiele: "morgen 9:00", "Fr 14:30", "in 2 Stunden", "2026-10-20 09:15".',
    'No message with ID {id} (give threads as t<ID>)': 'Keine Nachricht mit ID {id} (Threads als t<ID> angeben)',
    'Invalid ID: {id}': 'Ungültige ID: {id}',
    'Give a message ID or a thread ID (t<ID>)': 'Gib eine Nachrichten-ID oder eine Thread-ID (t<ID>) an',
    'No account {email}': 'Kein Konto {email}',
    'Account {email} has no folder "{folder}" (see: octo folders {email})': 'Konto {email} hat keinen Ordner „{folder}“ (siehe: octo folders {email})',
    'Unknown mailbox "{name}". Use: Inbox, Sent, Archive, Trash, Spam, pinned, snoozed, aside, reminders, newsenders, account@x.com or account@x.com:Folder':
      'Unbekanntes Postfach „{name}“. Verwende: Inbox, Sent, Archive, Trash, Spam, pinned, snoozed, aside, reminders, newsenders, konto@x.de oder konto@x.de:Ordner',
    'The app is not running — fetching new mail…': 'Die App läuft nicht — neue E-Mails werden abgerufen…',
    'Error: {message}': 'Fehler: {message}',
    'Unknown command "{cmd}". See: octo help': 'Unbekannter Befehl „{cmd}“. Siehe: octo help',

    // ── thread list (emails, search) ──
    Me: 'Ich',
    person: 'Person',
    'notif.': 'Benachr.',
    THREAD: 'THREAD',
    DATE: 'DATUM',
    FROM: 'VON',
    SUBJECT: 'BETREFF',
    'CAT.': 'KAT.',
    FLAGS: 'FLAGS',
    ACCOUNT: 'KONTO',
    'New senders awaiting a decision: {n} (octo emails newsenders)': 'Neue Absender warten auf eine Entscheidung: {n} (octo emails newsenders)',
    'Page {page}. Flags: U unread, P pinned, ! priority, A attachment, S snoozed, R reminder, N new sender, D draft, M muted, B set aside':
      'Seite {page}. Flags: U ungelesen, P angepinnt, ! Priorität, A Anhang, S zurückgestellt, R Erinnerung, N neuer Absender, D Entwurf, M stumm, B beiseite',
    'Give a topic or --filter': 'Gib ein Thema oder --filter an',
    'ID: {id} (thread t{thread}) · {date} · {account} · {folder}\nFrom: {from}\nSubject: {subject}':
      'ID: {id} (Thread t{thread}) · {date} · {account} · {folder}\nVon: {from}\nBetreff: {subject}',
    'Nothing found.': 'Nichts gefunden.',
    'Threads found: {total} (page {page})': 'Gefundene Threads: {total} (Seite {page})',

    // ── thread ──
    'Give a message ID or t<thread ID>': 'Gib eine Nachrichten-ID oder t<Thread-ID> an',
    'Thread does not exist': 'Thread existiert nicht',
    'Warning: not all message bodies were downloaded ({error})': 'Warnung: Nicht alle Nachrichteninhalte wurden heruntergeladen ({error})',
    'Thread t{id}: {subject}': 'Thread t{id}: {subject}',
    'Account: {account} · messages: {n} · category: {category}': 'Konto: {account} · Nachrichten: {n} · Kategorie: {category}',
    pinned: 'angepinnt',
    'snoozed until {time}': 'zurückgestellt bis {time}',
    'reminder {time}': 'Erinnerung {time}',
    'labels: {labels}': 'Labels: {labels}',
    UNREAD: 'UNGELESEN',
    'From: {from}': 'Von: {from}',
    'To: {to}': 'An: {to}',
    'Cc: {cc}': 'CC: {cc}',
    'Bcc: {bcc}': 'BCC: {bcc}',
    'Subject: {subject}': 'Betreff: {subject}',
    '📅 Contains an invitation (octo invite {id})': '📅 Enthält eine Einladung (octo invite {id})',
    '(no content)': '(kein Inhalt)',
    'Attachments:': 'Anhänge:',
    '(not downloaded — octo attachment {id})': '(nicht heruntergeladen — octo attachment {id})',
    NAME: 'NAME',
    SIZE: 'GRÖSSE',
    TYPE: 'TYP',
    PATH: 'PFAD',
    'DRAFT ID: {id} · {status}': 'ENTWURF ID: {id} · {status}',
    'send at {time}': 'Versand {time}',

    // ── attachment ──
    'Give an attachment ID (the ID column in octo thread)': 'Gib eine Anhangs-ID an (Spalte ID in octo thread)',
    'ID: {id}\nName: {name}\nSize: {size}\nType: {type}\nPath: {path}\nMessage: {message}':
      'ID: {id}\nName: {name}\nGröße: {size}\nTyp: {type}\nPfad: {path}\nNachricht: {message}',

    // ── accounts, folders, contacts, templates ──
    'no access': 'kein Zugriff',
    read: 'Lesen',
    triage: 'Sortieren',
    send: 'Senden',
    'AGENT ACCESS': 'AGENTENZUGRIFF',
    SYNC: 'SYNC',
    ERROR: 'FEHLER',
    'FOLDER (identifier)': 'ORDNER (Kennung)',
    ROLE: 'ROLLE',
    TOTAL: 'GESAMT',
    'UNREAD THREADS': 'UNGEL. THREADS',
    EMAIL: 'E-MAIL',
    CATEGORY: 'KATEGORIE',
    SENT: 'GES.',
    RECEIVED: 'EMPF.',
    LAST: 'ZULETZT',
    FIELDS: 'FELDER',
    MODIFIED: 'GEÄNDERT',
    'ID: {id}\nName: {name}\nSubject: {subject}\nTo: {to}': 'ID: {id}\nName: {name}\nBetreff: {subject}\nAn: {to}',
    'Fields:': 'Felder:',
    '(none)': '(keine)',

    // ── drafts, sending ──
    TO: 'AN',
    UPDATED: 'AKTUALISIERT',
    'SEND AT': 'VERSAND',
    'Cancel: octo unschedule <ID>': 'Abbrechen: octo unschedule <ID>',
    'Draft {id} deleted.': 'Entwurf {id} gelöscht.',
    'File not found: {path}': 'Datei nicht gefunden: {path}',
    'File {path} is larger than 25 MB': 'Datei {path} ist größer als 25 MB',
    file: 'Datei',
    'Status: draft (the ID will not change)': 'Status: Entwurf (die ID ändert sich nicht)',
    'Attachments: {list}': 'Anhänge: {list}',
    'Send: octo send {id}  ·  Open: octopus-mail://draft/{id}': 'Senden: octo send {id}  ·  Öffnen: octopus-mail://draft/{id}',
    'Give a draft ID': 'Gib eine Entwurfs-ID an',
    'Warning: the app is not running — the message will go out only when you start Octopus Mail or `octo daemon`.':
      'Warnung: Die App läuft nicht — die Nachricht wird erst gesendet, wenn du Octopus Mail oder `octo daemon` startest.',
    'Scheduled: {subject}\nSend at: {time}\nCancel: octo unschedule {id}': 'Geplant: {subject}\nVersand: {time}\nAbbrechen: octo unschedule {id}',
    'Sent: {subject} ({time})': 'Gesendet: {subject} ({time})',
    'Not sent (status: {status}): {error}': 'Nicht gesendet (Status: {status}): {error}',
    'Not sent (status: {status})': 'Nicht gesendet (Status: {status})',
    'Send cancelled. "{subject}" is a draft again (ID {id}).': 'Versand abgebrochen. „{subject}“ ist wieder ein Entwurf (ID {id}).',

    // ── actions, senders ──
    'Give an action (octo help)': 'Gib eine Aktion an (octo help)',
    '--folder must point to an account folder, e.g. account@x.com:Projects': '--folder muss auf einen Kontoordner verweisen, z. B. konto@x.de:Projekte',
    'Give --label': 'Gib --label an',
    'Unknown action "{action}"': 'Unbekannte Aktion „{action}“',
    'Action partly failed: {errors}': 'Aktion teilweise fehlgeschlagen: {errors}',
    'OK: {result} (threads: {threads})': 'OK: {result} (Threads: {threads})',
    'Category: people|notification|newsletter': 'Kategorie: people|notification|newsletter',
    'Give address(es) or @domain': 'Gib Adresse(n) oder @Domain an',

    // ── calendar, AI ──
    '{date} (all day)': '{date} (ganztägig)',
    START: 'BEGINN',
    END: 'ENDE',
    EVENT: 'TERMIN',
    CALENDAR: 'KALENDER',
    'MY RSVP': 'MEINE ANTW.',
    MEETING: 'MEETING',
    'No free slots in this range.': 'Keine freien Zeitfenster in diesem Zeitraum.',
    'Give --title and --start': 'Gib --title und --start an',
    'Created event {id}: {title} · {time}': 'Termin {id} erstellt: {title} · {time}',
    'Event deleted.': 'Termin gelöscht.',
    'This message does not contain an invitation.': 'Diese Nachricht enthält keine Einladung.',
    'octo rsvp <message ID> accept|maybe|decline': 'octo rsvp <Nachrichten-ID> accept|maybe|decline',
    'Invitation response sent.': 'Antwort auf Einladung gesendet.',
    'Sources: {list}': 'Quellen: {list}',

    // ── status, sync, daemon, history ──
    'Sync engine: running ({owner}, pid {pid})': 'Sync-Engine: läuft ({owner}, PID {pid})',
    'Sync engine: NOT running — start the app or `octo daemon`': 'Sync-Engine: läuft NICHT — starte die App oder `octo daemon`',
    '{email}: last sync {time} — ERROR: {error}': '{email}: letzter Sync {time} — FEHLER: {error}',
    '{email}: last sync {time}': '{email}: letzter Sync {time}',
    'Queued operations: {n}': 'Ausstehende Vorgänge: {n}',
    'Syncing {email}…': 'Synchronisiere {email}…',
    'Done.': 'Fertig.',
    'Sync is already running (the app or another daemon).': 'Synchronisierung läuft bereits (die App oder ein anderer Daemon).',
    'Octopus Mail daemon is running (Ctrl+C to stop).': 'Octopus Mail Daemon läuft (Strg+C zum Beenden).',
    WHEN: 'WANN',
    WHO: 'WER',
    ACTION: 'AKTION',
    TARGET: 'ZIEL',
    RESULT: 'ERGEBNIS',
    DETAILS: 'DETAILS',

    // ── home server (octo serve / octo server) ──
    'A sync engine is already running on this computer (the app or a daemon). Close it before starting the server.':
      'Auf diesem Computer läuft bereits eine Sync-Engine (die App oder ein Daemon). Beende sie, bevor du den Server startest.',
    [`Octopus Mail — home server is running.

Address:  {addresses}
Pairing code (valid for 15 min): {code}

In the app: Settings → Home server → enter the address and code. In a browser or on a phone, open the address.
New code: octo server pair · Device list: octo server devices · Ctrl+C to stop.`]: `Octopus Mail — Heimserver läuft.

Adresse:  {addresses}
Kopplungscode (15 Min. gültig): {code}

In der App: Einstellungen → Heimserver → Adresse und Code eingeben. Im Browser oder auf dem Smartphone die Adresse öffnen.
Neuer Code: octo server pair · Geräteliste: octo server devices · Strg+C zum Beenden.`,
    'Pairing code: {code}\nValid until: {time} (single use)': 'Kopplungscode: {code}\nGültig bis: {time} (einmalig verwendbar)',
    DEVICE: 'GERÄT',
    PAIRED: 'GEKOPPELT',
    'LAST SEEN': 'ZULETZT GESEHEN',
    'Give a device ID (octo server devices)': 'Gib eine Geräte-ID an (octo server devices)',
    'Access revoked.': 'Zugriff widerrufen.',
    'No such device.': 'Kein solches Gerät.',
  },
  plurals: {},
} satisfies Dictionary
