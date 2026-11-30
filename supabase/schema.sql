-- Otbasy Dukeni. Выполните целиком в Supabase: SQL Editor -> New query -> Run.
create extension if not exists pgcrypto with schema extensions;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  phone text unique not null,
  name text,
  role text not null default 'customer' check (role in ('customer','seller','developer')),
  created_at timestamptz default now()
);
create table public.reg_requests (
  id bigint generated always as identity primary key,
  phone text not null,
  name text,
  code text not null default (100000 + (('x' || encode(extensions.gen_random_bytes(3),'hex'))::bit(24)::int % 900000))::text,
  status text not null default 'pending' check (status in ('pending','approved','used')),
  created_at timestamptz default now()
);
create table public.products (
  id bigint generated always as identity primary key,
  category text not null,
  name text not null,
  name_kk text,
  description text,
  specs text,
  price numeric not null check (price >= 0),
  old_price numeric,
  is_new boolean default false,
  stock int not null default 0 check (stock >= 0),
  rating numeric default 0 check (rating between 0 and 5),
  photo_url text,
  festival boolean default false,
  created_at timestamptz default now()
);
create table public.promos (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('promo','ad','news')),
  title text not null,
  text text,
  photo_url text,
  created_at timestamptz default now()
);
create table public.reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  author text, text text not null, photo_url text,
  created_at timestamptz default now()
);
create table public.client_ads (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null, text text, price numeric, photo_url text,
  created_at timestamptz default now()
);
create table public.orders (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users,
  items jsonb not null, total numeric not null, address text,
  status text not null default 'Ожидает проверки оплаты',
  created_at timestamptz default now()
);

create function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('seller','developer'));
$$;

-- Регистрация только после подтверждённой заявки (2FA через WhatsApp).
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare ph text := split_part(new.email,'@',1); r public.reg_requests; rl text := 'customer';
begin
  select * into r from public.reg_requests where phone = ph and status = 'approved' order by id desc limit 1;
  if not found then raise exception 'Registration is not approved'; end if;
  update public.reg_requests set status = 'used' where id = r.id;
  if ph = '77071657417' then rl := 'seller'; elsif ph = '77081241853' then rl := 'developer'; end if;
  insert into public.profiles (id, phone, name, role) values (new.id, ph, r.name, rl);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.verify_code(p_phone text, p_code text) returns boolean language plpgsql security definer set search_path = public as $$
begin
  update public.reg_requests set status = 'approved'
   where id = (select id from public.reg_requests where phone = p_phone and code = p_code and status = 'pending'
               and created_at > now() - interval '30 minutes' order by id desc limit 1);
  return found;
end $$;

create function public.create_order(p_items jsonb, p_address text) returns bigint language plpgsql security definer set search_path = public as $$
declare it jsonb; pr public.products; tot numeric := 0; oid bigint;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    select * into pr from public.products where id = (it->>'id')::bigint for update;
    if not found or pr.stock < (it->>'qty')::int then raise exception 'Out of stock: %', it->>'id'; end if;
    update public.products set stock = stock - (it->>'qty')::int where id = pr.id;
    tot := tot + pr.price * (it->>'qty')::int;
  end loop;
  insert into public.orders (user_id, items, total, address) values (auth.uid(), p_items, tot, p_address) returning id into oid;
  return oid;
end $$;

-- Права и RLS
alter table public.profiles enable row level security;
alter table public.reg_requests enable row level security;
alter table public.products enable row level security;
alter table public.promos enable row level security;
alter table public.reviews enable row level security;
alter table public.client_ads enable row level security;
alter table public.orders enable row level security;

revoke all on public.reg_requests from anon, authenticated;
grant insert (phone, name) on public.reg_requests to anon;
grant select, update on public.reg_requests to authenticated;
revoke execute on function public.create_order(jsonb,text) from anon;
grant execute on function public.verify_code(text,text) to anon;

create policy "req insert" on public.reg_requests for insert to anon with check (true);
create policy "req staff read" on public.reg_requests for select to authenticated using (public.is_staff());
create policy "req staff update" on public.reg_requests for update to authenticated using (public.is_staff());

create policy "profile own or staff" on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());

create policy "products read" on public.products for select using (true);
create policy "products staff write" on public.products for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "promos read" on public.promos for select using (true);
create policy "promos staff write" on public.promos for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "reviews read" on public.reviews for select using (true);
create policy "reviews insert" on public.reviews for insert to authenticated with check (user_id = auth.uid());
create policy "reviews delete" on public.reviews for delete to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "ads read" on public.client_ads for select using (true);
create policy "ads insert" on public.client_ads for insert to authenticated with check (user_id = auth.uid());
create policy "ads update" on public.client_ads for update to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "ads delete" on public.client_ads for delete to authenticated using (user_id = auth.uid() or public.is_staff());

create policy "orders read" on public.orders for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "orders staff update" on public.orders for update to authenticated using (public.is_staff());

-- Фото
insert into storage.buckets (id, name, public) values ('photos','photos',true) on conflict do nothing;
create policy "photos read" on storage.objects for select using (bucket_id = 'photos');
create policy "photos upload" on storage.objects for insert to authenticated with check (bucket_id = 'photos');
create policy "photos delete" on storage.objects for delete to authenticated using (bucket_id = 'photos' and (owner = auth.uid() or public.is_staff()));

-- Заявки продавца и разработчика. Каждая заявка работает один раз.
insert into public.reg_requests (phone, name, status) values
  ('77071657417','Продавец','approved'),
  ('77081241853','Разработчик','approved');
