-- on&it Suppliers — Supabase setup
-- Paste all of this into Supabase → SQL Editor → New query, then press Run. Safe to run more than once.

-- 1. Tables: one row per supplier and per product, owned by the signed-in user
create table if not exists public.suppliers (
  id         text primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.items (
  id         text primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- 2. Row Level Security: each account sees and changes only its own rows
alter table public.suppliers enable row level security;
alter table public.items     enable row level security;

drop policy if exists "own suppliers" on public.suppliers;
create policy "own suppliers" on public.suppliers
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own items" on public.items;
create policy "own items" on public.items
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3. Photo storage: public bucket for display; only you can upload, list or delete your own folder
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

drop policy if exists "upload own photos" on storage.objects;
create policy "upload own photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "list own photos" on storage.objects;
create policy "list own photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "delete own photos" on storage.objects;
create policy "delete own photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
