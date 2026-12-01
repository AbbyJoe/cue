-- Which coaching takeaways the candidate has ticked off on the Coaching page.
-- Stored as the positions of done items in `takeaways`, e.g. [0, 2].
-- Run once in Supabase → SQL Editor, after the interview duration migration.

alter table public.coaching_sessions
  add column if not exists completed_takeaways jsonb not null default '[]'::jsonb;

comment on column public.coaching_sessions.completed_takeaways is 'Positions in takeaways that the candidate has marked as done.';
