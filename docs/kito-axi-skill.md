---
name: kito-axi
description: "Operate Kito local-first email and CalDAV calendar through the kito CLI with compact TOON output, a live dashboard, and --confirm safety guards for sending or permanent deletion. Use whenever a task touches local email, inbox triage, drafts, scheduled sending, or CalDAV calendar events."
user-invocable: false
---

# kito-axi

## House rules

- Always pass `--toon` (or run bare `kito` for the dashboard) to keep output compact and token-efficient.
- Read freely: `kito` (dashboard), `kito accounts --no-sync --toon`, `kito emails --toon`, `kito search --toon`, `kito thread <ID> --toon`, `kito events --toon`, `kito availability --toon`, `kito drafts --toon`, `kito scheduled --toon`.
- Safe writes (reversible): `kito draft ...`, `kito action archive|read|unread|pin|snooze|trash ...` may be executed when requested.
- High-impact writes (`kito send`, `kito action delete-forever`, `kito draft --delete`, `kito event delete`) **preview by default** and require `--confirm`. Never pass `--confirm` without explicit user approval in the current turn.

## Command discovery

- `kito` — compact TOON dashboard (unread counts, accounts, next 24h events)
- `kito --help` — full command index
