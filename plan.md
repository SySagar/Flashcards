# Implementation Plan

Build the vocabulary PWA in five phases. Each phase ends with a working, verifiable result.

## Phase 1 — Supabase foundation

- [ ] Create the Supabase project.
- [ ] Create the single email-and-password account.
- [ ] Create `cards` and `review_log` tables with `user_id` on both.
- [ ] Enable RLS and add owner-only policies for all operations.
- [ ] Add `submit_review` Postgres function to update a card and insert its log atomically.
- [ ] Store the project URL and publishable key for the frontend.

**Done when:** the tables exist, RLS blocks other users, and a review can be written through the RPC.

## Phase 2 — App shell and word management

- [x] Scaffold React + TypeScript + Vite.
- [x] Add Supabase client and sign-in screen.
- [x] Build the word list.
- [x] Build add, edit, and delete for word + meaning.
- [ ] Verify data appears in Supabase and survives reload.

**Done when:** words can be managed from the browser.

## Phase 3 — Study flow and FSRS

- [x] Add `ts-fsrs` with FSRS-7 and 90% desired retention.
- [x] Query due cards, oldest due first.
- [x] Build the reveal flow: word -> reveal meaning -> **Forgot** / **Remembered**.
- [x] Map Forgot to `Again` and Remembered to `Good`.
- [x] Persist resulting state, due date, and review log through `submit_review`.
- [x] Record `scheduler_version` on each card.
- [x] Daily limits: 5 new / 60 reviews, reset at 05:00 IST, with **Study extra**.
- [x] Add review-log retention: delete logs older than 15 days via `pg_cron`.

**Done when:** reviews reschedule cards correctly and history is recorded.

## Phase 4 — PWA and deployment

- [x] Add web manifest, icons, and service worker for static assets.
- [x] Deploy to Cloudflare Pages (free address).
- [x] Install on iPhone via Safari -> Share -> **Add to Home Screen**.
- [x] Sign in on phone and computer; confirm the same cards and progress.
- [x] Test adding a word on one device and reviewing it on the other.

**Done when:** the same account sees identical data across devices and the Home Screen app works.

## Phase 5 — Backups

- [x] Add a GitHub Actions workflow with a weekly cron and `workflow_dispatch`.
- [x] Export `cards` and `review_log` as compressed JSON via the Supabase API.
- [x] Add SELECT grants for the server-side `service_role` backup key.
- [ ] Apply `0004_backup_service_role_read.sql` to the live Supabase project.
- [ ] Store the secret key in GitHub Actions Secrets only.
- [x] Save backups to a separate private GitHub repository (rolling 14-week snapshot).
- [ ] Perform one restore test into a scratch table or project.

**Done when:** a backup can be produced on demand and restored.

## Acceptance criteria

- Add, edit, and delete word/meaning works.
- Only due cards are shown for study.
- Forgot and Remembered change the schedule via FSRS-7.
- Review history is stored with every review.
- One account sees the same data on iPhone and computer.
- App installs to the iPhone Home Screen.
- Weekly backup workflow runs and its output can be restored.

## Constraints to keep

- Core scope only: English word and meaning.
- No offline study in v1.
- No custom server; Supabase + Cloudflare Pages only.
- Never expose the Supabase secret key to the browser or repository.
