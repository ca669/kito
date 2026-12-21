<div align="center">

<img src="resources/brand/icon.svg" width="96" alt="Kito logo" />

# Kito

### A fast, local-first email client with Smart Inbox, AI, calendar, and your own home server instead of somebody else's cloud.

[![MIT license](https://img.shields.io/badge/license-MIT-52525b?style=flat-square)](LICENSE)
[![macOS · Windows · Linux](https://img.shields.io/badge/platform-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-18181b?style=flat-square)](#install)
[![Languages](https://img.shields.io/badge/languages-English%20%C2%B7%20Deutsch%20%C2%B7%20Polski-27272a?style=flat-square)](#features)
[![MCP](https://img.shields.io/badge/AI%20agents-MCP%20%2B%20CLI-27272a?style=flat-square)](#ai-agents-cli-and-mcp)

<br /><br />
<img src="docs/screenshots/desktop.png" alt="Kito desktop: Smart Inbox and conversation" width="1100" />

</div>

---

**Kito** brings modern email workflows — Smart Inbox, drag-to-triage quick actions, Gatekeeper, snooze, send later, follow-up reminders, templates, AI writing help, and CalDAV calendar — to plain IMAP/SMTP accounts **without sending your mailbox to a vendor's cloud**. Your mail, passwords, and AI data stay on your computer, or on your own home server if you want 24/7 sync and a mobile web UI.

Kito speaks **English, German, and Polish** (follows your system language automatically, or switch anytime in *Settings → Appearance & general*).

## Features

**Mail & Triage**
- Multi-account IMAP/SMTP with autodiscovery: **mailbox.org** (incl. custom domains via MX), Gmail (app password or OAuth), Outlook / Microsoft 365 (OAuth), iCloud, Fastmail, Yahoo, Zoho, GMX, Proton Bridge, and any IMAP server.
- Incremental sync, instant delivery via IMAP IDLE, conversation threading, and Gmail labels.
- **Drag-to-Action quick strip**: hover any mail or draft and click or drag vertically across multiple rows to archive, mark read/unread, or delete in one smooth sweep (with `Cmd/Ctrl+Z` undo).
- **Smart Inbox**: People / Notifications / Newsletters, collapsible group cards, Priority and Pinned — plus a collapsible or toggleable **All accounts** unified view so you can work globally or strictly per mailbox.
- **Per-account customization**: custom mailbox names in the sidebar, 10 curated account colors (+ optional RGB picker), account color rings around avatars, and locally cached **sender brand logos** (BIMI + favicons, with privacy toggle).
- **Gatekeeper**: screen new senders before they reach your inbox; accept or block individual addresses or whole domains.
- **Done**, pin, **snooze** in natural language, **set aside**, **remind me if nobody replies**, mute, one-click **unsubscribe** (RFC 8058), **undo**, and **undo send**.
- **Rich composer**: dialog mode by default (toggleable to inline in Settings), live **signature preview** right inside the message, **templates with placeholders**, aliases, **send later**, and server-synced drafts.
- Full-text search with Gmail-style operators (`from: has:attachment newer_than:7d in: filename:` …) and **smart folders**.
- Safe HTML rendering: remote images and **tracking pixels blocked** by default.

**AI** *(local with [Ollama](https://ollama.com), or Claude with your own API key)*
- Thread summaries, reply drafts in your voice, rewrite / shorten / change tone, translate, quick replies, write from a prompt, and **ask questions across your whole mailbox** with cited sources.

**Calendar & Contacts**
- **mailbox.org**, iCloud, Fastmail, Nextcloud (CalDAV), Google Calendar, ICS subscriptions, and local calendars; day / week / month / agenda views, invitations with Yes / Maybe / No, and **free slots**.
- Address book built from your mail plus Google Contacts.

<div align="center">
<img src="docs/screenshots/calendar.png" alt="Kito calendar: week view" width="900" />
</div>

**Home Server (instead of a vendor cloud)**
- `kito serve` on an always-on machine (Raspberry Pi, NAS, old laptop, or Docker) sends scheduled mail and wakes snoozed mail and reminders while your computers are off, with a phone-friendly web UI.

## Install

**macOS (Apple Silicon & Intel):** build a `.dmg` / `.zip` from source (`npm run dist:mac`). Local builds are automatically ad-hoc signed with `dev.kito.mail` so macOS notifications work out of the box.

**Windows:** build the NSIS installer (`npm run dist`).

**Linux:** build AppImage / `.deb` (`npm run dist:linux`).

**Docker (Home Server):**
```bash
docker compose -f deploy/docker-compose.yml up -d --build
docker compose -f deploy/docker-compose.yml exec octopus octo server pair
```

Keep the home server on your private network and reach it remotely via Tailscale or WireGuard; see [SECURITY.md](SECURITY.md).

## Build from source

Requires **Node.js 24**.

```bash
npm install
npm run dev           # desktop app with hot reload
npm run dist:mac      # macOS .dmg + .zip → dist/
npm run dist          # Windows installer → dist/
npm run dist:linux    # Linux AppImage + .deb → dist/
npm run dist:server   # home server archive → dist/
```

App data locations:
- **macOS:** `~/Library/Application Support/Kito`
- **Windows:** `%APPDATA%\Kito`
- **Linux:** `~/.config/Kito`

Passwords and OAuth tokens are stored in the OS secret store (macOS Keychain, Windows Credential Manager, GNOME Keyring / KWallet), never in the SQLite database.

## AI agents: CLI and MCP

```bash
kito emails                                   # Smart Inbox
kito search --filter "from:anna newer_than:7d"
kito draft --reply-to 123 --body "Thanks, Friday works for me."
kito send 45 --at "tomorrow 9:00"
kito unschedule 45
```

Copy the ready-made `claude mcp add …` command directly from *Settings → AI agents & CLI*. Each account starts with **read-only** agent access until you raise it in the app.

## Tests

```bash
npm run typecheck
npm run i18n:check    # verifies English, German and Polish translations
npm run greenmail     # local test mail server (Java 17+), keep running
npm test              # mail engine, home server and calendar tests
```

## License

[MIT](LICENSE). Kito started as a fork of [Octopus Mail](https://github.com/CFGPeter/octopus-mail) by Krabi and is independently developed and maintained.
