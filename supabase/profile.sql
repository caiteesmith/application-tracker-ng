-- Profiles and commute fields. Run once in the Supabase SQL editor after schema.sql. Safe to re-run.
-- Nothing here deletes or changes existing rows.

-- 1. Profile: one row per user, readable and writable only by that user ------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text,
  last_name text,
  avatar_path text,                 -- path in the private screenshots bucket: <user_id>/avatar/<file>
  home_location text,               -- city or ZIP, used as the starting point for directions
  target_salary numeric,
  preferred_location_types text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all to authenticated
  using      ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- 2. Commute details on applications (only filled in for hybrid and onsite roles) --
alter table public.applications add column if not exists commute_minutes integer;
alter table public.applications add column if not exists office_days smallint;

-- Profile pictures reuse the private "screenshots" bucket. Its policy already limits
-- each user to files under their own <user_id>/ folder, so no new storage policy is needed.
