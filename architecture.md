# Architecture

A single-user English vocabulary PWA. Words, meanings, and review progress live in Supabase so the same data is available on iPhone and computer. There is no custom backend server.

```text
iPhone / computer
        |
        v
React + TypeScript PWA  (Cloudflare Pages, free)
        |
        v
Supabase Auth + API + PostgreSQL  (free tier)
        |
        v
cards + review_log
```

## Stack

| Area | Choice |
|---|---|
| App | Responsive PWA, installable to the iPhone Home Screen from Safari |
| Frontend | React + TypeScript + Vite; Formik for forms; Zustand for shared loading and API errors |
| Scheduling | `ts-fsrs`, FSRS-7, 90% initial desired retention |
| Database | Supabase PostgreSQL (free tier) |
| Login | One Supabase email-and-password account |
| Access control | Row Level Security (RLS), one row owner per user |
| Hosting | Cloudflare Pages Free (free `*.pages.dev` address) |
| Offline study | Not included in v1; studying and editing require internet |
| Backups | Weekly GitHub Actions export of app tables |

Supabase Free includes a 500 MB database, which is ample for vocabulary and review history. Free projects may pause after about a week of low activity and do not include automatic backups, so the scheduled export is required.

## Scope

The first version does exactly three things:

1. Add, edit, and delete an English word and its meaning.
2. Study due words: show the word, attempt recall, reveal the meaning, then choose **Forgot** or **Remembered**.
3. Show the same cards and progress after signing in on another device.

No decks, tags, audio, AI, notifications, analytics, or extra study modes.

## Review model

- **Forgot** maps to FSRS `Again`.
- **Remembered** maps to FSRS `Good`.
- FSRS computes the next due date and memory state; the app persists the result.
- Record the scheduler version with each card so a future FSRS upgrade does not silently reinterpret old state.

## Data model

Two tables, both owned by `user_id`.

### `cards`

| Column | Purpose |
|---|---|
| `id` | UUID primary key |
| `user_id` | Owner, references the auth user |
| `word` | English word |
| `meaning` | Meaning or definition |
| `due` | Next review time |
| `last_review` | Last review time, nullable |
| `state` | FSRS card state |
| `stability`, `stability_fast`, `difficulty` | FSRS-7 memory values |
| `reps`, `lapses` | Review counters |
| `scheduler_version` | FSRS version used to produce the state |
| `created_at`, `updated_at` | Timestamps |

### `review_log`

| Column | Purpose |
|---|---|
| `id` | UUID primary key |
| `user_id` | Owner |
| `card_id` | Reviewed card |
| `rating` | FSRS rating (`Again` or `Good` in v1) |
| `reviewed_at` | Timestamp |
| `scheduled_days` | Interval produced by the scheduler |
| `state_before`, `state_after` | Card state transition |
| `stability_after`, `difficulty_after` | Resulting memory values |

## Security

- The browser uses Supabase's **publishable key** only. It is safe to ship because RLS restricts access.
- Every table has RLS enabled with policies requiring `user_id = auth.uid()` for select, insert, update, and delete.
- App-table access is granted to the `authenticated` role; `anon` gets no access. The server-side `service_role` has `SELECT` access for backups and bypasses RLS.
- The Supabase **secret key** is never shipped to the browser. It is used only by the backup job and stored in GitHub Actions Secrets.

## UI state and feedback

- Form field values, validation errors, and submit status are owned by Formik.
- Zustand tracks shared in-flight operations and a dismissible global API-error message.
- Screen-local `hasLoaded` flags distinguish the initial fetch from a genuinely empty result; they do not duplicate API error or request state.
- Services throw typed `AppError`s. `runWithLoading` centralizes global loading and error feedback while components retain only the state needed to render their data.

## Atomic review write

A review changes the card state and appends a history row. These must not diverge, so they happen in one Postgres function (RPC) called by the client:

```text
submit_review(card_id, rating, new_state, scheduled_days, ...)
  -> update cards
  -> insert review_log
  -> single transaction
```

Card CRUD uses the Supabase API directly.

## PWA

- Served over HTTPS by Cloudflare Pages.
- Manifest and icons provide the Home Screen experience.
- `vite-plugin-pwa` (Workbox) generates the service worker and precaches the static app shell at build time. Supabase API responses are not cached, so cards and review data always come from the cloud.
- Install flow on iPhone: Safari -> Share -> **Add to Home Screen**, keeping **Open as Web App** enabled.

## Backups

- GitHub Actions scheduled workflow, weekly on Sunday at 04:00 IST with a buffer before review-log retention, plus manual `workflow_dispatch`.
- Exports the `cards` and `review_log` tables as paginated, compressed JSON through the Supabase API.
- Compressed exports are pushed to a separate private GitHub repository, which keeps 14 weekly snapshots by force-rewriting a rolling branch.
- Restore tests use a disposable Supabase project and remap exported rows to that project's scratch Auth user.
- The Supabase CLI full dump is a later option if schema-level recovery is ever needed.
