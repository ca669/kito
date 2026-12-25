<div align="center">

<img src="resources/brand/icon.svg" width="96" alt="Kito logo" />

# Kito

### A fast, local-first desktop mail client with Smart Inbox, OpenPGP, task integrations, AI, calendar, and your own home server.

[![Version](https://img.shields.io/badge/version-0.6.1-2563eb?style=flat-square)](package.json)
[![MIT license](https://img.shields.io/badge/license-MIT-52525b?style=flat-square)](LICENSE)
[![macOS · Windows · Linux](https://img.shields.io/badge/platform-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-18181b?style=flat-square)](#install)
[![Languages](https://img.shields.io/badge/languages-English%20%C2%B7%20Deutsch%20%C2%B7%20Polski-27272a?style=flat-square)](#features)
[![MCP](https://img.shields.io/badge/AI%20agents-CLI%20%2B%20MCP%20%2B%20Skills-27272a?style=flat-square)](#ai-agents-cli-and-mcp)

<br /><br />
<img src="docs/screenshots/desktop.png" alt="Kito desktop: Smart Inbox and conversation view" width="1100" />

</div>

---

**Kito** brings modern email workflows — Smart Inbox, drag-to-triage quick actions, Gatekeeper, snooze, send later, OpenPGP encryption, Mail-to-Task integrations, AI assistance, and a built-in CalDAV calendar — to standard IMAP/SMTP accounts **without routing your mailbox through a third-party cloud**. Your mail, passwords, PGP keys, and API tokens stay on your computer (or on your own home server if you want 24/7 sync and a mobile web UI).

Kito speaks **English, German, and Polish** (follows your OS language automatically, or switch anytime in *Settings → Appearance & general*).

---

## Features

### Mail & Fast Triage
- **Multi-account IMAP/SMTP with autodiscovery**: works with Gmail (app password or OAuth), Outlook / Microsoft 365 (OAuth), iCloud, Fastmail, mailbox.org, Yahoo, Zoho, GMX, mail.com, Proton Bridge, and any custom IMAP/SMTP server.
- **Smart Inbox & Flexible Sidebar**: automatically separates *People*, *Notifications*, and *Newsletters* with collapsible group cards, *Priority* and *Pinned*. Collapse or disable the unified *All accounts* section to work strictly per mailbox, with compact one-line account rows and unread badges.
- **Drag-to-Action Quick Strip**: hover any message or draft and click or drag vertically across multiple rows to archive, mark read/unread, or delete in a single sweep (with full `Cmd/Ctrl+Z` undo).
- **Gatekeeper**: screen first-time senders before they land in your inbox — accept or block individual addresses or entire domains.
- **Workflows**: Done, Pin, natural-language **Snooze**, **Set Aside**, **Remind me if nobody replies**, Mute, one-click RFC 8058 **Unsubscribe**, **Undo**, and configurable **Undo Send**.
- **Subscriptions & Unsubscribe Hub**: dedicated overview of all your newsletters and mailing lists with read-rate indicators, 1-click RFC 8058 unsubscribe, bulk archive-by-sender (with Undo), and block controls.
- **Private Thread Notes & Quick Filters**: attach private local notes to any conversation (`N`, searchable via `has:note` and `note:<text>`), filter any mailbox with one-click pills (*Unread*, *Attachments*, *Pinned*, *Notes*), and press **`?`** anytime for the keyboard shortcuts cheat sheet.
- **Inline Attachment Quick-Preview**: inspect images (with zoom), PDFs, and text/JSON/code attachments directly inside Kito without launching external apps.
- **Per-account visual identity**: custom mailbox names in the sidebar, 10 curated account colors (+ optional RGB picker), account color rings around avatars, and locally cached sender brand logos (BIMI + favicons, with a privacy toggle).
- **Fast inline search & Smart Folders**: toggle search right in the mailbox header (`Cmd/Ctrl+F` or `/`) with Gmail-style operators (`from:`, `has:attachment`, `newer_than:7d`, `in:`, `filename:`), and save frequent searches as smart folders.
- **Privacy by default**: remote images and tracking pixels are blocked automatically; passwords, OAuth tokens, integration tokens, and private PGP keys live in your OS secret store (macOS Keychain, Windows Credential Manager, GNOME Keyring / KWallet).

### Rich Composer & OpenPGP Encryption

<div align="center">
<img src="docs/screenshots/composer.png" alt="Kito composer dialog with live signature preview and OpenPGP lock" width="960" />
</div>

- **Dialog or inline composer**: opens in a clean dialog by default (toggleable to inline below the thread), with live rendered **signature preview**, **templates with placeholders**, sender aliases, **send later**, **multilingual Pre-Send Attachment Guard** (EN/DE/PL), and server-synced drafts.
- **Built-in OpenPGP** *(via `openpgp.js`, no external GPG required)*:
  - Generate modern **Curve25519** key pairs locally or import existing ASCII-armored public/private keys under *Settings → OpenPGP*.
  - Sign or encrypt & sign outgoing messages directly from the lock icon in the composer footer (automatically encrypts to your own key as well so sent messages stay readable).
  - Incoming PGP-encrypted and signed emails are automatically decrypted and verified with clear status badges.

### Task & Ticket Integrations

<div align="center">
<img src="docs/screenshots/integrations.png" alt="Kito integrations: Apple Reminders, Todoist, GitHub Issues, Jira Cloud, Linear" width="960" />
</div>

- Turn any email into a task or issue with a single click or shortcut **`T`** — prefilled with subject, sender, snippet, optional due date, and an automatic deep link (`kito-mail://thread/<id>`) back to the conversation.
- **Supported destinations**:
  - **Apple Reminders** *(native macOS integration — works out of the box with no API token)*
  - **Todoist**
  - **GitHub Issues**
  - **Jira Cloud**
  - **Linear**

### Calendar & Menu Bar Meetings

<div align="center">
<img src="docs/screenshots/calendar.png" alt="Kito calendar week view" width="960" />
</div>

- **CalDAV, Google Calendar, Apple Calendar, ICS & local calendars**: connect iCloud, Fastmail, Nextcloud, mailbox.org, Google Calendar, read-only ICS feeds, import directly from macOS **Apple Calendar.app** with one click, or keep calendars purely local.
- Day, Week, Month, and Agenda views, RFC 5545/6047 cross-client invitations & RSVPs (*Yes / Maybe / No*), **Find a free slot**, and **Insert free time slots** directly inside the email composer.
- **One-click meeting links (Google Meet, Microsoft Teams, mailbox.org OpenTalk)**: supports separate **guest & host links** for mailbox.org OpenTalk waiting rooms so invited attendees receive the guest link while you join directly as host.
- **Configurable event reminders & system notifications**: choose your default reminder lead time (*Off*, *At time of event*, *5 / 10 / 15 / 30 min*, *1 hour*) globally in *Settings → Calendars* or per event.
- **Menu bar next-meeting & 1-click Join**: the system tray / macOS menu bar shows your next upcoming event, displays a subtle countdown shortly before start, and lets you open video meeting links with one click.

### Subscriptions & Unsubscribe Hub

<div align="center">
<img src="docs/screenshots/subscriptions.png" alt="Kito Subscriptions Hub with read-rate badges and 1-click unsubscribe" width="960" />
</div>

- Dedicated overview of all recurring newsletters and mailing lists across your accounts, with **read-rate indicators**, **RFC 8058 1-click unsubscribe**, **bulk archive-by-sender** (with full Undo), and instant search & sorting.

### Themes, Customization & Native macOS Feel

<div align="center">
<img src="docs/screenshots/settings.png" alt="Kito settings with 5 color palettes" width="960" />
</div>

- **5 curated color palettes** (*Midnight*, *Amber*, *Forest*, *Indigo*, *Monochrome*) in both Light and Dark modes (or match your OS automatically).
- **Frameless macOS titlebar** (`hiddenInset`) with integrated traffic lights, native overlay scrollbars, `Cmd+,` settings shortcut, and grouped searchable settings.

### Local or Cloud AI

<div align="center">
<img src="docs/screenshots/ai-opencode.png" alt="Kito AI settings with Ollama, OpenCode Inference API, and Claude" width="960" />
</div>

- Works **100% locally with [Ollama](https://ollama.com)**, with **[OpenCode](https://opencode.ai) Inference API** (`opencode.ai/inference/openai/v1`, live model discovery & streaming), with **Claude** using your own API key, or experimentally via your locally installed **Claude Code / Codex CLI** (runs headless in an empty temp folder with tools disabled — note that you are responsible for complying with your CLI provider’s Terms of Service and subscription rules).
- Thread summaries with **interactive To-Do markers** (one click to bookmark action items into Kito's built-in local **To-Do list** `G` → `O` or send to Jira/GitHub/Linear/Reminders/Todoist), **automatic AI analysis for standard contacts & `@domains`**, reply drafts in your persona/voice, rewrite / shorten / change tone, translate, quick replies, write from a prompt, and **Ask AI** across your entire mailbox with clickable message citations.

### Home Server *(optional)*
- Run `kito serve` on a Raspberry Pi, NAS, old laptop, or Docker container for 24/7 scheduled sending, snooze wake-ups, reminders, and a mobile-friendly web UI — no vendor cloud required.

---

## AI agents: CLI, MCP and Skills

Kito includes an agent-friendly CLI (`kito` / `kito-cli`) with compact **TOON** output (`--toon`), a single-command inbox/calendar dashboard, and **`--confirm`** safety previews for destructive actions (sending, permanent deletion, deleting drafts or events).

```bash
kito                                          # compact TOON dashboard
kito emails --toon                            # Smart Inbox
kito search --filter "from:anna newer_than:7d" --toon
kito draft --reply-to 123 --body "Thanks, Friday works for me."
kito send 45 --at "tomorrow 9:00" --confirm
kito skill list                               # check installed agent skills
```

- **One-click Agent Skills** (*Settings → AI agents & CLI*): install the `kito-axi` skill directly into **Claude Code**, **Codex**, or **Antigravity**.
- **MCP Server**: copy the ready-made `claude mcp add …` command or `claude_desktop_config.json` snippet directly from Settings.
- Every account defaults to **read-only** agent access until you explicitly grant *Triage* or *Send (+ calendar)* in the app.

---

## Install

Download the latest prebuilt installer for **macOS**, **Windows**, **Linux**, or the **Home Server** from the [GitHub Releases](https://github.com/ca669/kito/releases/latest) page:

- **macOS (Apple Silicon)**: download `Kito-*-arm64.dmg` and drag `Kito.app` into `/Applications`. Local and release builds are ad-hoc signed (`dev.kito.mail`) so native macOS notifications work out of the box. Because there is no paid Apple Developer notarization yet, run once if Gatekeeper blocks the first launch:
  ```bash
  xattr -cr /Applications/Kito.app
  ```
- **Windows (x64)**: download and run `Kito-Setup-*.exe`.
- **Linux (x64)**: download `Kito-*.AppImage` or `Kito-*.deb`.
- **Docker (Home Server)**:
  ```bash
  docker compose -f deploy/docker-compose.yml up -d --build
  docker compose -f deploy/docker-compose.yml exec octopus kito server pair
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

## Tests

```bash
npm run typecheck
npm run i18n:check    # verifies English, German and Polish translations
npm run greenmail     # local test mail server (Java 17+), keep running
npm test              # mail engine, home server and calendar tests
node --test tests/pgp.test.mjs
```

---

[![As seen on Open Source Alternatives](https://www.opensourcealternatives.to/badge-osa.svg)](https://www.opensourcealternatives.to)

## License

[MIT](LICENSE). Kito started as a fork of [Octopus Mail](https://github.com/CFGPeter/octopus-mail) and is independently developed and maintained.
