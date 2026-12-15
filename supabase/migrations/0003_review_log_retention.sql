-- 0003: delete review logs older than 15 days.
-- Requires pg_cron to be enabled in Supabase: Database -> Extensions -> pg_cron.

create index if not exists review_log_reviewed_at_idx
  on public.review_log (reviewed_at);

-- Make the schedule idempotent.
select cron.unschedule(jobid)
from cron.job
where jobname = 'purge-review-log';

-- 23:45 UTC = 05:15 IST, just after the 05:00 IST study-day reset.
select cron.schedule(
  'purge-review-log',
  '45 23 * * *',
  $$ delete from public.review_log
     where reviewed_at < now() - interval '15 days'; $$
);
