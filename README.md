# Mains Dashboard

A RemNote plugin for UPSC Mains flashcards.

## Dashboard

- One button starts today's cards: 20, 40 or 50. Up to half are revision, and the rest are new cards from GS 1, 2 and 3.
- A table shows every GS paper by last answer. Pressing a number starts those cards.
- Ten past questions to write each day from 1 January 2027.
- Two calendars, for cards and for answers, up to the exam.

## GS pages

- One row per subject, with its main heads. Press a head to read its page or practise its cards.

## What it touches

- It only reads your notes and cards. The day's plan and the answers you mark as written are kept in RemNote's plugin storage. Nothing is sent anywhere else.
- It works only in the knowledge bases listed in `src/lib/config.ts`.

## Build

```bash
npm install
npm test
npm run build   # makes PluginZip.zip
```

In RemNote: Settings → Plugins → Build → Upload plugin.
