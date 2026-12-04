-- Исправления после schema.sql. Уже применено к проекту OtbasyDukeni.
-- Для нового проекта выполните этот файл ПОСЛЕ schema.sql.
revoke execute on function public.create_order(jsonb,text) from public, anon;
grant execute on function public.create_order(jsonb,text) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;
revoke execute on function public.verify_code(text,text) from public;
grant execute on function public.verify_code(text,text) to anon, authenticated;

alter table public.products
  add column if not exists emoji text,
  add column if not exists photo_credit text,
  add column if not exists market_lo numeric,
  add column if not exists market_hi numeric;

alter table public.reg_requests add column if not exists attempts int not null default 0;

create or replace function public.verify_code(p_phone text, p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
declare r public.reg_requests;
begin
  select * into r from public.reg_requests
   where phone = p_phone and status = 'pending' and created_at > now() - interval '30 minutes'
   order by id desc limit 1;
  if not found or r.attempts >= 5 then return false; end if;
  if r.code = p_code then
    update public.reg_requests set status = 'approved' where id = r.id;
    return true;
  end if;
  update public.reg_requests set attempts = attempts + 1 where id = r.id;
  return false;
end $$;

create table if not exists public.settings (
  key text primary key,
  value jsonb,
  updated_at timestamptz default now()
);
alter table public.settings enable row level security;
create policy "settings read" on public.settings for select using (true);
create policy "settings staff write" on public.settings for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
