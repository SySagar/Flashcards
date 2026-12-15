# Flashcards

A personal English vocabulary flashcard app with spaced repetition, usable on iPhone and computer from the same account.

It is a work in progress. Phase 1 (Supabase database setup) is complete; the app itself is not built yet.

## Stack

- React + TypeScript + Vite (PWA)
- Supabase (PostgreSQL, Auth, Row Level Security)
- Cloudflare Pages (free static hosting)
- `ts-fsrs` (FSRS-7 scheduling)

## How it works

- Add an English word and its meaning.
- Review due words: show the word, reveal the meaning, then choose **Forgot** or **Remembered**.
- The same cards and progress are available on any device signed in to the account.

## Project layout

```
architecture.md                 architecture and decisions
plan.md                         phase-by-phase implementation plan
supabase/migrations/0001_init.sql  tables, RLS policies, review function
```

## Status

| Phase | Description | Status |
|---|---|---|
| 1 | Supabase schema, RLS, review function | Done |
| 2 | React app, sign-in, word management | Not started |
| 3 | Study flow and FSRS scheduling | Not started |
| 4 | PWA and deployment | Not started |
| 5 | Backups | Not started |

See `architecture.md` for the design and `plan.md` for the build steps.
