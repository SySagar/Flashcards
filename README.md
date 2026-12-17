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

## PWA

The production build includes a web app manifest, Home Screen icons, and a Workbox service worker that precaches the static app shell. Word and review data always come from Supabase; the service worker does not cache Supabase responses.

- Icons live in `public/icons/` and can be regenerated with `npm run icons`.
- The service worker is generated at build time by `vite-plugin-pwa`.
- Test the installable build locally with `npm run build && npm run preview`.
- The dev server (`npm run dev`) does not register the service worker.

## Deploy to Cloudflare Pages

1. Push the project to a GitHub repository.
2. In Cloudflare, open **Workers & Pages → Create application → Pages → Connect to Git** and select the repository.
3. Use these build settings:
   - Production branch: `main`
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Root directory: `/`
4. Add build environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `NODE_VERSION=24` (`ts-fsrs` requires Node 24 or newer)
5. Deploy and copy the resulting `https://<project>.pages.dev` address.
6. In Supabase **Authentication → URL Configuration**, set the **Site URL** to that address.
7. On iPhone, open the address in Safari, tap **Share → Add to Home Screen**, keep **Open as Web App** enabled, and add it.

## Backups (Phase 5)

The GitHub Actions workflow at `.github/workflows/backup.yml` runs weekly on Sunday at 04:00 IST (Saturday 22:30 UTC), with a buffer before Supabase's 23:45 UTC review-log cleanup. It can also be started manually with **Actions → Supabase backup → Run workflow**. It exports all rows from `cards` and `review_log` using stable ID pagination, compresses them as a versioned `.json.gz` archive, and pushes it into a separate private repository. That repository keeps a rolling snapshot of the 14 newest weekly backups (about three months) and rewrites its branch on each run to avoid unbounded backup history. The local `backups/` directory is gitignored.

The local workspace keeps both repositories side-by-side under `/home/sagar/work/`:

```text
/home/sagar/work/
├── flashcards/          # app source (can remain public)
└── flashcards-backups/  # private backup destination
```

### Configure the workflow

Keep the app/source repository public if you prefer; the **backup destination repository must be private**. In the public app repository, open **Settings → Secrets and variables → Actions** and add:

Before rerunning the export, apply `supabase/migrations/0004_backup_service_role_read.sql` in the live Supabase project's SQL Editor. It grants the server-side `service_role` SELECT access to `cards` and `review_log`; the backup key bypasses RLS but still requires table-level grants.

First create a private GitHub repository named `Flashcards-Backups` under the same owner, with no README/license/gitignore initialization. Push the prepared local sibling repo:

```bash
cd /home/sagar/work/flashcards-backups
git remote add origin git@github.com:SySagar/Flashcards-Backups.git
git push -u origin main
```

The dedicated `main` branch must allow force-pushes because each weekly run replaces it with the latest rolling snapshot.

- `SUPABASE_URL` — the project URL.
- `SUPABASE_SECRET_KEY` — the Supabase secret key (or legacy `service_role` key). Never use the publishable key here. This secret is only read by the backup job and must not be added to Cloudflare or committed to Git.
- `BACKUP_REPO_TOKEN` — a fine-grained GitHub token with access limited to the private backup repository and **Contents: Read and write** permission.

Also add the Actions repository variable `BACKUP_REPOSITORY` with the destination in `owner/repository` format, for example `SySagar/Flashcards-Backups`. The workflow verifies the destination is private before publishing. It uses Node.js 24 and has read-only permissions on the source repository; the fine-grained token is used only for the backup repository.

### Run a restore test

Use a **separate disposable Supabase project**, never the live project:

1. Apply the project's migrations to the scratch project and create a scratch Auth user.
2. Clone the private backup repository, or download the desired `.json.gz` file from its `backups/` folder.
3. Find the scratch Auth user's UUID in **Authentication → Users**.
4. With Node.js 24 installed, run the restore utility from the repository root, pointing it only at the scratch project:

   ```bash
   RESTORE_CONFIRM_SCRATCH=YES \
   SUPABASE_URL=https://<scratch-project-ref>.supabase.co \
   SUPABASE_SECRET_KEY=<scratch-project-secret-key> \
   RESTORE_USER_ID=<scratch-auth-user-uuid> \
   BACKUP_FILE=../flashcards-backups/backups/flashcards-<timestamp>.json.gz \
   node scripts/restore-scratch.mjs
   ```

   The utility refuses to target the source project, maps the exported `user_id` values to the scratch user, restores cards before review logs, and reports restored row counts. Confirm those counts match the archive's `row_counts` and inspect the scratch tables before considering the restore test complete. Delete the scratch project afterward.

The rolling backup repository keeps the newest 14 weekly exports. Download a file elsewhere if you need a separate long-term copy.

## Tests

```bash
npm test          # single run
npm run test:backup # backup export tests
npm run test:watch
```

## Status

| Phase | Description | Status |
|---|---|---|
| 1 | Supabase schema, RLS, review function | Done |
| 2 | React app, sign-in, word management | Done |
| 3 | Study flow and FSRS scheduling | Done |
| 4 | PWA and deployment | Done |
| 5 | Backups | Workflow and restore utility built; GitHub secrets and scratch restore test pending |

See `architecture.md` for the design and `plan.md` for the build steps.
