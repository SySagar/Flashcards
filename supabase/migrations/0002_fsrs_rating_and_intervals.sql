-- 0002: align ratings with FSRS and store fractional scheduled intervals.
--
-- FSRS rating values: Again = 1, Hard = 2, Good = 3, Easy = 4.
-- This app only uses Again (1) and Good (3); the earlier schema wrongly allowed 4.

alter table public.review_log
  drop constraint if exists review_log_rating_check;

-- Earlier rows could have used 4 for "Good"; FSRS Good is 3.
update public.review_log
   set rating = 3
 where rating = 4;

alter table public.review_log
  add constraint review_log_rating_check check (rating in (1, 3));

-- ts-fsrs v6 returns fractional scheduled days (e.g. 0.00069 for a 1-minute step).
alter table public.cards
  alter column scheduled_days type double precision using scheduled_days::double precision;

alter table public.review_log
  alter column scheduled_days type double precision using scheduled_days::double precision;

-- The function signature changes: p_scheduled_days is now double precision.
drop function if exists public.submit_review(
  uuid, smallint, timestamptz, timestamptz, smallint, double precision,
  double precision, integer, integer, integer, integer, integer,
  double precision, text
);

create or replace function public.submit_review(
  p_card_id          uuid,
  p_rating           smallint,
  p_due              timestamptz,
  p_last_review      timestamptz,
  p_state            smallint,
  p_stability        double precision,
  p_difficulty       double precision,
  p_elapsed_days     integer,
  p_scheduled_days   double precision,
  p_reps             integer,
  p_lapses           integer,
  p_learning_steps   integer,
  p_stability_fast   double precision default null,
  p_scheduler_version text default 'FSRS-7'
)
returns void
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_user_id      uuid := auth.uid();
  v_state_before smallint;
begin
  if v_user_id is null then
    raise exception 'not authenticated';
  end if;

  if p_rating not in (1, 3) then
    raise exception 'rating must be Again (1) or Good (3)';
  end if;

  select state
    into v_state_before
    from public.cards
   where id = p_card_id
     and user_id = v_user_id
     for update;

  if not found then
    raise exception 'card not found';
  end if;

  update public.cards
     set due               = p_due,
         last_review       = p_last_review,
         state             = p_state,
         stability         = p_stability,
         stability_fast    = p_stability_fast,
         difficulty        = p_difficulty,
         elapsed_days      = p_elapsed_days,
         scheduled_days    = p_scheduled_days,
         reps              = p_reps,
         lapses            = p_lapses,
         learning_steps    = p_learning_steps,
         scheduler_version = p_scheduler_version
   where id = p_card_id
     and user_id = v_user_id;

  insert into public.review_log (
    user_id, card_id, rating, reviewed_at, scheduled_days, elapsed_days,
    state_before, state_after, stability_after, difficulty_after
  ) values (
    v_user_id, p_card_id, p_rating, p_last_review, p_scheduled_days, p_elapsed_days,
    v_state_before, p_state, p_stability, p_difficulty
  );
end;
$$;

revoke all on function public.submit_review(
  uuid, smallint, timestamptz, timestamptz, smallint, double precision,
  double precision, integer, double precision, integer, integer, integer,
  double precision, text
) from public, anon;

grant execute on function public.submit_review(
  uuid, smallint, timestamptz, timestamptz, smallint, double precision,
  double precision, integer, double precision, integer, integer, integer,
  double precision, text
) to authenticated;
