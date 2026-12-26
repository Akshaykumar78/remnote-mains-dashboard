# Mains Dashboard

A RemNote plugin for UPSC Mains flashcards. It plans each day up to the exam, shows how every topic stands, and turns folder pages into a progress list.

## The day

- 50 cards on a normal day: 30 new and 20 to revise. Short is 10, long is 75.
- One button starts the day. When a topic's share is done, the next topic opens by itself.
- **Swap** puts another topic in a row's place for today.
- A missed day adds nothing to the next one. After four days away, the first day back is half a day.
- No new cards in the last ten days, only Must topics and weak cards.

## Priorities

- **Must**: revised until strong.
- **Should**: seen, then revised once.
- **Light**: seen once, and back only when weak.

Topics are ordered by the marks their past questions carried. The arrows move a topic or a whole subject up or down. If time runs short, Light goes to the end of the queue first, then Should, never Must.

## Words

- **Seen**: reviewed at least once. Practice counts; a reset starts again.
- **Weak**: answered Forgot or Hard, and not yet Good on two different days since.
- **Strong**: three good answers on three days, each at least two days after the one before.

## What it touches

It never changes a note, a card, a tag or a schedule. The plan and your priorities are kept in RemNote's plugin storage. It works only in the knowledge bases listed in `src/lib/config.ts`, where the exam date, the daily numbers and the subjects are set too.

## Build

```bash
npm install
npm test
npm run build   # makes PluginZip.zip
```

In RemNote: Settings → Plugins → Build → Upload plugin.
