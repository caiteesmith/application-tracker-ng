-- Run once in the Supabase SQL editor. Safe to re-run.
-- The Streamlit app connected straight to Postgres and filtered by user_id in code.
-- The Angular app talks to Supabase from the browser with the anon key, so
-- Row-Level Security is now what keeps each user's data private.

-- 1. Row-Level Security on the existing tables -----------------------------
alter table public.applications enable row level security;
alter table public.snapshots    enable row level security;

drop policy if exists "own applications" on public.applications;
create policy "own applications" on public.applications
  for all to authenticated
  using      ((select auth.uid())::text = user_id::text)
  with check ((select auth.uid())::text = user_id::text);

drop policy if exists "own snapshots" on public.snapshots;
create policy "own snapshots" on public.snapshots
  for all to authenticated
  using      ((select auth.uid())::text = user_id::text)
  with check ((select auth.uid())::text = user_id::text);

-- 2. Private bucket for job-posting screenshots ----------------------------
-- Files are stored as <user_id>/<application_id>/<timestamp>_<name>.
insert into storage.buckets (id, name, public)
values ('screenshots', 'screenshots', false)
on conflict (id) do nothing;

drop policy if exists "own screenshots" on storage.objects;
create policy "own screenshots" on storage.objects
  for all to authenticated
  using      (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);
