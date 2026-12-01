-- How long each interview call actually lasted, in seconds. `duration` stays as the length chosen at setup.
-- Run once in Supabase → SQL Editor, after the coaching sessions migration.

alter table public.interviews
  add column if not exists duration_seconds integer check (duration_seconds is null or duration_seconds >= 0);

comment on column public.interviews.duration_seconds is 'Actual call length in seconds. Null for interviews saved before this column existed.';
