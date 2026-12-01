-- Coaching sessions: a candidate talks through a scored interview with the AI coach (PRD §14.2).
-- Run once in Supabase → SQL Editor, after the workspaces migration.

create table if not exists public.coaching_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  interview_id uuid not null references public.interviews (id) on delete cascade,
  -- ElevenLabs conversation id for voice sessions; null for text sessions.
  conversation_id text unique,
  mode text not null check (mode in ('voice', 'text')),
  transcript jsonb not null default '[]'::jsonb,
  takeaways jsonb not null default '[]'::jsonb,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  created_at timestamptz not null default now()
);

comment on table public.coaching_sessions is 'One row per coaching conversation about a scored interview. Written by the server after checking ownership.';

create index if not exists coaching_sessions_interview_idx
  on public.coaching_sessions (interview_id, created_at);

create index if not exists coaching_sessions_user_idx
  on public.coaching_sessions (user_id, created_at desc);

alter table public.coaching_sessions enable row level security;

drop policy if exists "Coaching sessions: owner can read" on public.coaching_sessions;
create policy "Coaching sessions: owner can read"
  on public.coaching_sessions for select
  to authenticated
  using ((select auth.uid()) = user_id);
