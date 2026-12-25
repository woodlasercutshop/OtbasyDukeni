-- Cloud sync for Jasmin / Otbasy Dukeni.
-- Run once in Supabase SQL Editor after 002_sync_fix.sql.

create or replace function public.is_seller() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'seller'
  );
$$;
revoke execute on function public.is_seller() from public, anon;
grant execute on function public.is_seller() to authenticated;

alter table public.products add column if not exists is_new_year boolean default false;

alter table public.reviews
  add column if not exists product_id bigint references public.products(id) on delete cascade,
  add column if not exists status text not null default 'approved'
    check (status in ('pending','approved','rejected'));

alter table public.reviews alter column status set default 'pending';

drop policy if exists "reviews read" on public.reviews;
drop policy if exists "reviews approved read" on public.reviews;
drop policy if exists "reviews staff read" on public.reviews;
drop policy if exists "reviews delete" on public.reviews;
drop policy if exists "reviews seller update" on public.reviews;

create policy "reviews approved read" on public.reviews
  for select using (status = 'approved');
create policy "reviews staff read" on public.reviews
  for select to authenticated using (public.is_staff());
create policy "reviews seller update" on public.reviews
  for update to authenticated using (public.is_seller())
  with check (public.is_seller());
create policy "reviews seller delete" on public.reviews
  for delete to authenticated using (public.is_seller());

drop policy if exists "promos staff write" on public.promos;
create policy "promos seller write" on public.promos
  for all to authenticated using (public.is_seller())
  with check (public.is_seller());

drop policy if exists "ads insert" on public.client_ads;
drop policy if exists "ads update" on public.client_ads;
drop policy if exists "ads delete" on public.client_ads;
create policy "ads seller insert" on public.client_ads
  for insert to authenticated with check (public.is_seller() and user_id = auth.uid());
create policy "ads seller update" on public.client_ads
  for update to authenticated using (public.is_seller())
  with check (public.is_seller());
create policy "ads seller delete" on public.client_ads
  for delete to authenticated using (public.is_seller());

create table if not exists public.debtors (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  phone text not null,
  name text not null,
  items jsonb not null,
  total numeric not null check (total >= 0),
  due_at date not null,
  commission_percent numeric not null default 0 check (commission_percent >= 0),
  paid boolean not null default false,
  created_at timestamptz default now()
);
alter table public.debtors enable row level security;

update public.promos
set title = 'До нового года осталось совсем немного!'
where title = 'До нового года осталось совсем немногл...';

drop policy if exists "debtors own insert" on public.debtors;
drop policy if exists "debtors own read" on public.debtors;
drop policy if exists "debtors seller read" on public.debtors;
drop policy if exists "debtors seller update" on public.debtors;

create policy "debtors own insert" on public.debtors
  for insert to authenticated with check (user_id = auth.uid());
create policy "debtors own read" on public.debtors
  for select to authenticated using (user_id = auth.uid());
create policy "debtors seller read" on public.debtors
  for select to authenticated using (public.is_seller());
create policy "debtors seller update" on public.debtors
  for update to authenticated using (public.is_seller())
  with check (public.is_seller());
