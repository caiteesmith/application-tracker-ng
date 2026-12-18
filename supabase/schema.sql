-- Tables (skipped if they already exist from the Streamlit app)
create table if not exists public.applications (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  company text not null,
  title text not null,
  location_type text,
  location_detail text,
  salary_min numeric,
  salary_max numeric,
  link_url text,
  status text not null default 'Applied',
  description_short text,
  notes text,
  applied_date date,
  next_follow_up_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.snapshots (
  id bigint generated always as identity primary key,
  application_id bigint not null references public.applications(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  image_path text not null,
  captured_at timestamptz not null default now()
);

-- Row-Level Security: each user sees only their own rows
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

-- Private bucket for screenshots, stored as <user_id>/<app_id>/<file>
insert into storage.buckets (id, name, public)
values ('screenshots', 'screenshots', false)
on conflict (id) do nothing;

drop policy if exists "own screenshots" on storage.objects;
create policy "own screenshots" on storage.objects
  for all to authenticated
  using      (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'screenshots' and (storage.foldername(name))[1] = (select auth.uid())::text);