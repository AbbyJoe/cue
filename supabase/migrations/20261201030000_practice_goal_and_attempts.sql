-- Weekly practice goal (PRD §14.6) and answer attempts: warm-ups now, retries and drills later (§14.4, §14.5).
-- Run once in Supabase → SQL Editor, after the takeaway progress migration.

alter table public.profiles
  add column if not exists weekly_goal smallint not null default 3 check (weekly_goal between 1 and 7);

comment on column public.profiles.weekly_goal is 'Practice days per week the candidate is aiming for.';

create table if not exists public.answer_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source text not null check (source in ('retry', 'drill', 'warmup')),
  -- For retries: the original interview and the question's position in it.
  interview_id uuid references public.interviews (id) on delete cascade,
  question_index integer,
  workspace_id uuid references public.workspaces (id) on delete set null,
  question text not null default '',
  category text not null default '',
  level text not null default '',
  difficulty text not null default '',
  conversation_id text unique,
  transcript jsonb not null default '[]'::jsonb,
  -- Single-answer feedback. Null for warm-ups, which are not scored.
  feedback jsonb,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  created_at timestamptz not null default now()
);

comment on table public.answer_attempts is 'Short practice: warm-ups, and later retries and drills. Written by the server after checking ownership.';

create index if not exists answer_attempts_user_created_idx
  on public.answer_attempts (user_id, created_at desc);

alter table public.answer_attempts enable row level security;

drop policy if exists "Answer attempts: owner can read" on public.answer_attempts;
create policy "Answer attempts: owner can read"
  on public.answer_attempts for select
  to authenticated
  using ((select auth.uid()) = user_id);
