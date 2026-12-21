# Contributing

Thanks for helping! Kito is an open-source project, so small, focused pull requests work best.

## Getting started

```bash
npm install
npm run dev          # app with hot reload
npm run typecheck
npm run greenmail    # local test mail server (needs Java 17+), keep it running
npm test             # mail engine, home server and calendar tests
npm run demo:seed && npm run demo   # demo profile with sample mail
```

Tests and the demo never touch your real profile: they run with `OCTO_HOME` pointing to a
temporary folder and `OCTO_SECRETS=memory|file`. Please keep it that way in new tests.

## Guidelines

- UI texts are written in English and wrapped in `t()` / `tp()` from `src/shared/i18n.ts`; add German and Polish
  translations to the matching files in `src/shared/locales/de/` and `src/shared/locales/pl/`. `npm run i18n:check` lists anything missing.
- Colours come only from the theme tokens in `src/renderer/src/index.css` (light and dark).
- Engine changes need a test in `tests/` (GreenMail covers IMAP/SMTP).
- Kito is an independent project. Do not contribute code, images or text taken from
  proprietary apps.
