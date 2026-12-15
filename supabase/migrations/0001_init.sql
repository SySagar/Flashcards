-- Phase 1: schema, row-level security, and atomic review write
-- Run this once in the Supabase SQL Editor for the flashcards project.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.cards (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,

  word              text not null check (length(btrim(word)) > 0),
  meaning           text not null check (length(btrim(meaning)) > 0),

  -- FSRS scheduling state (ts-fsrs Card shape)
  due               timestamptz not null default now(),
  last_review       timestamptz,
  state             smallint not null default 0,   -- 0 New, 1 Learning, 2 Review, 3 Relearning
  stability         double precision,
  stability_fast    double precision,              -- FSRS-7
  difficulty        double precision,
  elapsed_days      integer not null default 0,
  scheduled_days    integer not null default 0,
  learning_steps    integer not null default 0,
  reps              integer not null default 0,
  lapses            integer not null default 0,

  scheduler_version text not null default 'FSRS-7',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create table if not exists public.review_log (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  card_id           uuid not null references public.cards (id) on delete cascade,

  rating            smallint not null check (rating in (1, 4)), -- Again / Good in v1
  reviewed_at       timestamptz not null default now(),
  scheduled_days    integer,
  elapsed_days      integer,
  state_before      smallint,
  state_after       smallint,
  stability_after   double precision,
  difficulty_after  double precision
);

create index if not exists cards_user_due_idx
  on public.cards (user_id, due);

create index if not exists review_log_user_card_idx
  on public.review_log (user_id, card_id, reviewed_at desc);

-- Keep updated_at fresh for direct card edits from the client.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
    return new;
    end;
    $$;

drop trigger if exists cards_set_updated_at on public.cards;
create trigger cards_set_updated_at
  before update on public.cards
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.cards enable row level security;
alter table public.review_log enable row level security;

drop policy if exists cards_select_own on public.cards;
create policy cards_select_own on public.cards
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists cards_insert_own on public.cards;
create policy cards_insert_own on public.cards
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists cards_update_own on public.cards;
create policy cards_update_own on public.cards
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists cards_delete_own on public.cards;
create policy cards_delete_own on public.cards
  for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists review_log_select_own on public.review_log;
create policy review_log_select_own on public.review_log
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists review_log_insert_own on public.review_log;
create policy review_log_insert_own on public.review_log
  for insert to authenticated
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

-- The browser uses the publishable key. Anonymous visitors must not reach app tables.
revoke all on table public.cards from anon;
revoke all on table public.review_log from anon;

grant select, insert, update, delete on table public.cards to authenticated;
grant select, insert on table public.review_log to authenticated;

-- ---------------------------------------------------------------------------
-- Atomic review write
-- Updates the card and inserts its review log in one transaction.
-- ---------------------------------------------------------------------------

create or replace function public.submit_review(
  p_card_id          uuid,
  p_rating           smallint,
  p_due              timestamptz,
  p_last_review      timestamptz,
  p_state            smallint,
  p_stability        double precision,
  p_difficulty       double precision,
  p_elapsed_days     integer,
  p_scheduled_days   integer,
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

  if p_rating not in (1, 4) then
    raise exception 'rating must be Again (1) or Good (4)';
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
  double precision, integer, integer, integer, integer, integer,
  double precision, text
) from public, anon;

grant execute on function public.submit_review(
  uuid, smallint, timestamptz, timestamptz, smallint, double precision,
  double precision, integer, integer, integer, integer, integer,
  double precision, text
) to authenticated;
