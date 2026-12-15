# Flashcards

A personal English vocabulary flashcard app with spaced repetition, usable on iPhone and computer from the same account.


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
supabase/migrations/            schema, FSRS compatibility, review-log retention
```

## Run locally

1. Create `.env` from the example and fill in your Supabase project URL and publishable key:

   ```bash
   cp .env.example .env
   ```

2. Install and start:

   ```bash
   npm install
   npm run dev
   ```

3. Open the printed local URL and sign in with the account created in Phase 1.

## Review-log retention

The scheduled `pg_cron` job removes rows from `review_log` that are more than 15 days old. It runs daily at 05:15 IST, after the 05:00 IST study-day reset. The current FSRS scheduling state is stored on each `cards` row and is not removed by log cleanup. Apply `supabase/migrations/0003_review_log_retention.sql` in Supabase for the job to take effect.

## Tests

```bash
npm test          # single run
npm run test:watch
```

## Status

| Phase | Description | Status |
|---|---|---|
| 1 | Supabase schema, RLS, review function | Done |
| 2 | React app, sign-in, word management | Built locally; awaiting live verification |
| 3 | Study flow and FSRS scheduling | Built locally; migrations and live verification pending |
| 4 | PWA and deployment | Not started |
| 5 | Backups | Not started |

See `architecture.md` for the design and `plan.md` for the build steps.
