-- Магазин «Жасмин»: таблицы, права и функции. Копия рабочей базы Supabase от 29.12.2026.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade, phone text not null unique, name text,
  role text not null default 'customer' check (role in ('customer','seller','developer')), created_at timestamptz default now()
);
create table if not exists public.reg_requests (
  id bigint generated always as identity primary key, phone text not null, name text,
  code text not null default (100000 + (('x' || encode(extensions.gen_random_bytes(3), 'hex'))::bit(24)::int % 900000))::text,
  status text not null default 'pending' check (status in ('pending','approved','used')), created_at timestamptz default now(), attempts int not null default 0
);
create table if not exists public.products (
  id bigint generated always as identity primary key, category text not null, name text not null, name_kk text, description text, specs text,
  price numeric not null check (price >= 0), old_price numeric, is_new boolean default false, stock int not null default 0 check (stock >= 0),
  rating numeric default 0 check (rating between 0 and 5), photo_url text, festival boolean default false, created_at timestamptz default now(),
  emoji text, photo_credit text, market_lo numeric, market_hi numeric, is_new_year boolean default false, description_kk text, specs_kk text,
  photos jsonb not null default '[]'::jsonb constraint products_photos_list check (jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 11)
);
create table if not exists public.promos (
  id bigint generated always as identity primary key, kind text not null check (kind in ('promo','ad','news')), title text not null, text text, photo_url text, created_at timestamptz default now()
);
create table if not exists public.reviews (
  id bigint generated always as identity primary key, user_id uuid default auth.uid() references auth.users(id) on delete set null, author text, text text not null, photo_url text,
  created_at timestamptz default now(), product_id bigint references public.products(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','approved','rejected'))
);
create table if not exists public.client_ads (
  id bigint generated always as identity primary key, user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null, text text, price numeric, photo_url text, created_at timestamptz default now()
);
create table if not exists public.orders (
  id bigint generated always as identity primary key, user_id uuid references auth.users(id) on delete set null, items jsonb not null, total numeric not null, address text,
  status text not null default 'Ожидает проверки оплаты', created_at timestamptz default now(), phone text, name text
);
create table if not exists public.debtors (
  id bigint generated always as identity primary key, order_id bigint unique references public.orders(id) on delete set null, user_id uuid references auth.users(id) on delete set null,
  phone text not null, name text not null, items jsonb not null, total numeric not null check (total >= 0), due_at date not null,
  commission_percent numeric not null default 0.5 check (commission_percent >= 0), paid boolean not null default false, created_at timestamptz default now(),
  hidden_seller boolean not null default false, hidden_dev boolean not null default false
);
create table if not exists public.settings (key text primary key, value jsonb, updated_at timestamptz default now());
create table if not exists public.sales_archive (id bigint primary key, created_at timestamptz not null, total numeric not null, items jsonb not null default '[]'::jsonb);
create table if not exists public.client_book (phone text primary key, name text, created_at timestamptz not null default now());
create table if not exists public.push_config (id int primary key default 1 check (id = 1), pub text, prv text, hook text not null default encode(extensions.gen_random_bytes(32), 'hex'));
create table if not exists public.push_subs (
  endpoint text primary key, user_id uuid not null references auth.users(id) on delete cascade, p256dh text not null, auth text not null,
  lang text not null default 'ru' check (lang in ('ru','kk')), created_at timestamptz not null default now()
);
create index if not exists push_subs_user on public.push_subs(user_id);
insert into public.push_config(id) values (1) on conflict do nothing;

-- ---------- Функции ----------
CREATE OR REPLACE FUNCTION public.archive_debts(p_ids bigint[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n int; r text;
begin
  select role into r from public.profiles where id = auth.uid();
  if r is null or r not in ('seller','developer') then raise exception 'permission denied'; end if;
  update public.debtors set hidden_seller = hidden_seller or r = 'seller', hidden_dev = hidden_dev or r = 'developer' where id = any(p_ids) and paid;
  get diagnostics n = row_count;
  delete from public.debtors where paid and hidden_seller and hidden_dev;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.clear_db(p_clients boolean, p_orders boolean, p_requests boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a int := 0; b int := 0; c int := 0; kc int := 0; ko int := 0; n int;
begin
  if not public.is_staff() then raise exception 'permission denied'; end if;
  if p_orders then
    insert into public.sales_archive (id, created_at, total, items) select o.id, o.created_at, o.total, o.items from public.orders o
      where o.status = 'Выдан' and not exists (select 1 from public.debtors d where d.order_id = o.id and not d.paid) on conflict (id) do nothing;
    delete from public.orders o where o.status = 'Отменён' or (o.status = 'Выдан' and not exists (select 1 from public.debtors d where d.order_id = o.id and not d.paid));
    get diagnostics b = row_count; select count(*) into ko from public.orders;
  end if;
  if p_requests then
    delete from public.reg_requests where status = 'used' or created_at < now() - interval '1 hour'; get diagnostics c = row_count;
  end if;
  if p_clients then
    delete from auth.users u using public.profiles p where p.id = u.id and p.role = 'customer'
      and not exists (select 1 from public.debtors d where (d.user_id = p.id or d.phone = p.phone) and not d.paid)
      and not exists (select 1 from public.orders o where (o.user_id = p.id or o.phone = p.phone) and o.status not in ('Выдан','Отменён'));
    get diagnostics a = row_count; delete from public.client_book where phone is not null; get diagnostics n = row_count; a := a + n;
    select count(*) into kc from public.profiles where role = 'customer';
  end if;
  return jsonb_build_object('clients', a, 'orders', b, 'requests', c, 'clients_kept', kc, 'orders_kept', ko);
end $function$
;

CREATE OR REPLACE FUNCTION public.create_order(p_items jsonb, p_address text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare it record; pr public.products; me public.profiles; tot numeric := 0; oid bigint; res jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Cart is empty'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) e where coalesce((e->>'qty')::int, 0) < 1) then raise exception 'Invalid quantity'; end if;
  select * into me from public.profiles where id = auth.uid();
  for it in select (e->>'id')::bigint as id, sum((e->>'qty')::int)::int as qty from jsonb_array_elements(p_items) e group by 1 order by 1 loop
    select * into pr from public.products where id = it.id for update;
    if not found or pr.stock < it.qty then raise exception 'Out of stock: %', it.id; end if;
    update public.products set stock = stock - it.qty where id = pr.id;
    tot := tot + pr.price * it.qty;
    res := res || jsonb_build_object('id', pr.id, 'qty', it.qty, 'name', pr.name, 'nameKk', coalesce(pr.name_kk, pr.name), 'price', pr.price, 'debt', pr.price * it.qty);
  end loop;
  insert into public.orders (user_id, phone, name, items, total, address) values (auth.uid(), me.phone, coalesce(me.name, me.phone), res, tot, p_address) returning id into oid;
  return oid;
end $function$
;

CREATE OR REPLACE FUNCTION public.debt_paid_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.paid and not old.paid then
    update public.orders set status = 'Оплата подтверждена' where id = new.order_id and status = 'Отсрочка оплаты';
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.debt_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d record; late int; n int := 0; cnt int; s numeric; td date := (now() at time zone 'Asia/Almaty')::date;
begin
  for d in select * from public.debtors where not paid and user_id is not null loop
    late := td - d.due_at;
    if late in (-1, 0, 1, 2, 3, 5) or (late > 0 and late % 7 = 0) then
      n := n + 1;
      if late < 0 then perform public.push_send(d.user_id, 'Завтра срок оплаты долга', public.money(d.total) || '. При просрочке начисляется 0,5 % в день.', 'Ертең қарызды төлеу мерзімі', public.money(d.total) || '. Мерзімі өтсе, күніне 0,5 % есептеледі.', 'me', 'debt' || d.id);
      elsif late = 0 then perform public.push_send(d.user_id, 'Сегодня срок оплаты долга', public.money(d.total) || '. С завтрашнего дня начисляется 0,5 % в день.', 'Бүгін қарызды төлеу мерзімі', public.money(d.total) || '. Ертеңнен бастап күніне 0,5 % есептеледі.', 'me', 'debt' || d.id);
      else perform public.push_send(d.user_id, 'Долг просрочен: ' || late || ' дн.', 'К оплате ' || public.money(d.total + round(d.total * d.commission_percent / 100 * late)) || ' с пеней 0,5 % в день.', 'Қарыз мерзімі өтті: ' || late || ' күн', 'Төлеуге ' || public.money(d.total + round(d.total * d.commission_percent / 100 * late)) || ', күніне 0,5 % өсімпұлмен.', 'me', 'debt' || d.id); end if;
    end if;
  end loop;
  select count(*), sum(total) into cnt, s from public.debtors where not paid and due_at < td;
  if cnt > 0 then perform public.push_send(null, 'Просроченные долги: ' || cnt, 'Сумма без пени: ' || public.money(s), 'Мерзімі өткен қарыздар: ' || cnt, 'Өсімпұлсыз сома: ' || public.money(s), 'd', 'late'); end if;
  return n;
end $function$
;

CREATE OR REPLACE FUNCTION public.drop_push(p_endpoint text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid() $function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare ph text := split_part(new.email,'@',1); r public.reg_requests; rl text := 'customer';
begin
  select * into r from public.reg_requests where phone = ph and status = 'approved' order by id desc limit 1;
  if not found then raise exception 'Registration is not approved'; end if;
  update public.reg_requests set status = 'used' where id = r.id;
  -- Роли продавца и разработчика переносятся вместе с данными. Номеров в этом файле нет.
  select value into rl from home.kv where key = 'role:' || ph and value in ('seller', 'developer'); rl := coalesce(rl, 'customer');
  insert into public.profiles (id, phone, name, role) values (new.id, ph, r.name, rl);
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.jarr(p jsonb, k text)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ select case when jsonb_typeof(p->k) = 'array' then p->k else '[]'::jsonb end $function$
;

CREATE OR REPLACE FUNCTION public.import_db(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a int; b int; c int; d int; n int; r text;
begin
  select role into r from public.profiles where id = auth.uid();
  if r is null or r not in ('seller','developer') then raise exception 'permission denied'; end if;
  perform set_config('jasmin.quiet','1',true);
  insert into public.client_book (phone, name, created_at) select distinct on (x.phone) x.phone, x.name, coalesce(x.created_at, now()) from jsonb_to_recordset(public.jarr(p,'clients')) x(phone text, name text, created_at timestamptz)
    where x.phone ~ '^7\d{10}$' and not exists (select 1 from public.profiles q where q.phone = x.phone) on conflict (phone) do nothing;
  get diagnostics a = row_count;
  insert into public.orders (id, user_id, phone, name, items, total, address, status, created_at) overriding system value
    select x.id, q.id, x.phone, x.name, coalesce(x.items,'[]'), x.total, x.address, x.status, coalesce(x.created_at, now()) from jsonb_to_recordset(public.jarr(p,'orders')) x(id bigint, phone text, name text, items jsonb, total numeric, address text, status text, created_at timestamptz)
    left join public.profiles q on q.phone = x.phone
    where x.id > 0 and x.total >= 0 and x.status in ('Ожидает проверки оплаты','Отсрочка оплаты','Оплата подтверждена','Готов к выдаче','Выдан','Отменён') on conflict (id) do nothing;
  get diagnostics b = row_count;
  delete from public.sales_archive s using public.orders o where o.id = s.id;
  insert into public.debtors as t (id, order_id, user_id, phone, name, items, total, due_at, commission_percent, paid, created_at) overriding system value
    select x.id, case when exists (select 1 from public.orders o where o.id = x.order_id) and not exists (select 1 from public.debtors e where e.order_id = x.order_id and e.id <> x.id) then x.order_id end, q.id, x.phone, coalesce(x.name, x.phone), coalesce(x.items,'[]'), x.total, x.due_at, 0.5, coalesce(x.paid,false), coalesce(x.created_at, now())
    from jsonb_to_recordset(public.jarr(p,'debtors')) x(id bigint, order_id bigint, phone text, name text, items jsonb, total numeric, due_at date, paid boolean, created_at timestamptz)
    left join public.profiles q on q.phone = x.phone where x.id > 0 and x.phone is not null and x.due_at is not null and x.total >= 0
    on conflict (id) do update set hidden_seller = t.hidden_seller and r <> 'seller', hidden_dev = t.hidden_dev and r <> 'developer' where (r = 'seller' and t.hidden_seller) or (r = 'developer' and t.hidden_dev);
  get diagnostics c = row_count;
  insert into public.reg_requests (id, phone, name, status, created_at) overriding system value
    select x.id, x.phone, x.name, 'used', coalesce(x.created_at, now()) from jsonb_to_recordset(public.jarr(p,'requests')) x(id bigint, phone text, name text, status text, created_at timestamptz)
    where x.id > 0 and x.phone is not null and x.status = 'used' on conflict (id) do nothing;
  get diagnostics d = row_count;
  perform setval(pg_get_serial_sequence('public.orders','id'), greatest((select coalesce(max(id),1) from public.orders), (select last_value from public.orders_id_seq)));
  perform setval(pg_get_serial_sequence('public.debtors','id'), greatest((select coalesce(max(id),1) from public.debtors), (select last_value from public.debtors_id_seq)));
  perform setval(pg_get_serial_sequence('public.reg_requests','id'), greatest((select coalesce(max(id),1) from public.reg_requests), (select last_value from public.reg_requests_id_seq)));
  return jsonb_build_object('clients', a, 'orders', b, 'debtors', c, 'requests', d);
end $function$
;

CREATE OR REPLACE FUNCTION public.is_developer()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'developer');
$function$
;

CREATE OR REPLACE FUNCTION public.is_seller()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'seller'
  );
$function$
;

CREATE OR REPLACE FUNCTION public.is_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('seller','developer'));
$function$
;

CREATE OR REPLACE FUNCTION public.link_history()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  update public.orders set user_id = new.id where user_id is null and phone = new.phone;
  update public.debtors set user_id = new.id where user_id is null and phone = new.phone;
  delete from public.client_book where phone = new.phone;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.mark_deferred(p_order_id bigint, p_due_at date, p_commission_percent numeric)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o public.orders; pr public.profiles;
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if p_due_at is null or p_due_at < (now() at time zone 'Asia/Almaty')::date then raise exception 'Invalid due date'; end if;
  select * into o from public.orders where id = p_order_id and user_id = auth.uid() for update;
  if not found then raise exception 'Order not found'; end if;
  if o.status <> 'Ожидает проверки оплаты' then raise exception 'Order status cannot be changed'; end if;
  select * into pr from public.profiles where id = auth.uid();
  insert into public.debtors (order_id, user_id, phone, name, items, total, due_at, commission_percent, paid)
  values (o.id, auth.uid(), pr.phone, coalesce(pr.name, pr.phone), o.items, o.total, p_due_at, 0.5, false);
  update public.orders set status = 'Отсрочка оплаты' where id = o.id;
end $function$
;

CREATE OR REPLACE FUNCTION public.money(n numeric)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$ select replace(to_char(round(n), 'FM999,999,999,999'), ',', ' ') || ' ₸' $function$
;

CREATE OR REPLACE FUNCTION public.order_status_sync()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare it jsonb; k int; pr public.profiles;
begin
  if new.status = old.status then return new; end if;
  if new.status = 'Отменён' or old.status = 'Отменён' then
    k := case when new.status = 'Отменён' then 1 else -1 end;
    for it in select * from jsonb_array_elements(new.items) loop
      update public.products set stock = stock + k * (it->>'qty')::int where id = (it->>'id')::bigint;
    end loop;
  end if;
  if new.status = 'Отменён' then delete from public.debtors where order_id = new.id and not paid;
  elsif new.status = 'Оплата подтверждена' then update public.debtors set paid = true where order_id = new.id and not paid;
  elsif new.status = 'Отсрочка оплаты' then
    select * into pr from public.profiles where id = new.user_id;
    insert into public.debtors (order_id, user_id, phone, name, items, total, due_at, commission_percent, paid)
    values (new.id, new.user_id, coalesce(pr.phone, new.phone), coalesce(pr.name, new.name, new.phone), new.items, new.total, (now() at time zone 'Asia/Almaty')::date + 7, 0.5, false)
    on conflict (order_id) do nothing;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.push_events()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare kk text;
begin
  if tg_table_name = 'reg_requests' then
    if (select count(*) from public.reg_requests where created_at > now() - interval '1 minute') > 5 then return new; end if;
    perform public.push_send(null, 'Новая заявка на вход', left(coalesce(new.name,''),60) || ', +' || new.phone || '. Отправьте код.', 'Кіруге жаңа өтінім', left(coalesce(new.name,''),60) || ', +' || new.phone || '. Код жіберіңіз.', 'r', 'req' || new.id);
  elsif tg_table_name = 'orders' and tg_op = 'INSERT' then
    perform public.push_send(null, 'Новый заказ № ' || new.id, public.money(new.total) || ' · ' || coalesce(new.name,''), 'Жаңа тапсырыс № ' || new.id, public.money(new.total) || ' · ' || coalesce(new.name,''), 'o', 'ord' || new.id);
  elsif tg_table_name = 'orders' then
    if new.status <> old.status and new.user_id is not null and new.user_id is distinct from auth.uid() then
      kk := case new.status when 'Ожидает проверки оплаты' then 'Төлемді тексеруді күтуде' when 'Отсрочка оплаты' then 'Төлемді кейінге қалдыру' when 'Оплата подтверждена' then 'Төлем расталды' when 'Готов к выдаче' then 'Беруге дайын' when 'Выдан' then 'Берілді' else 'Болдырылмады' end;
      perform public.push_send(new.user_id, 'Заказ № ' || new.id || ': ' || new.status, public.money(new.total), 'Тапсырыс № ' || new.id || ': ' || kk, public.money(new.total), 'me', 'ord' || new.id);
    end if;
  elsif tg_table_name = 'debtors' then
    perform public.push_send(null, 'Покупка в долг', new.name || ', ' || public.money(new.total) || '. Срок: ' || to_char(new.due_at,'DD.MM.YYYY'), 'Қарызға сатып алу', new.name || ', ' || public.money(new.total) || '. Мерзімі: ' || to_char(new.due_at,'DD.MM.YYYY'), 'd', 'debt' || new.id);
  elsif tg_table_name = 'reviews' and tg_op = 'INSERT' then
    if new.status = 'pending' then perform public.push_send(null, 'Новый отзыв', coalesce(new.author,'') || ': ' || left(new.text,100), 'Жаңа пікір', coalesce(new.author,'') || ': ' || left(new.text,100), 'v', 'rev' || new.id); end if;
  elsif tg_table_name = 'reviews' then
    if new.status = 'approved' and old.status <> 'approved' and new.user_id is not null then perform public.push_send(new.user_id, 'Ваш отзыв опубликован', 'Спасибо за отзыв!', 'Пікіріңіз жарияланды', 'Пікіріңізге рақмет!', '', 'rev' || new.id); end if;
  end if;
  return new;
exception when others then raise warning 'push event: %', sqlerrm; return new;
end $function$
;

-- Отличие от Supabase: адрес функции уведомлений находится внутри этого сервера.
CREATE OR REPLACE FUNCTION public.push_send(p_user uuid, p_ru_t text, p_ru_b text, p_kk_t text, p_kk_b text, p_tab text, p_tag text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare h text; ids uuid[];
begin
  if current_setting('jasmin.quiet', true) = '1' then return; end if;
  if p_user is null then select array_agg(id) into ids from public.profiles where role in ('seller','developer'); else ids := array[p_user]; end if;
  if not exists (select 1 from public.push_subs where user_id = any(ids)) then return; end if;
  select hook into h from public.push_config where id = 1;
  perform net.http_post(url := 'http://home/functions/v1/jasmin-push',
    body := jsonb_build_object('users', to_jsonb(ids), 'ru', jsonb_build_object('t', p_ru_t, 'b', p_ru_b), 'kk', jsonb_build_object('t', p_kk_t, 'b', p_kk_b), 'tab', p_tab, 'tag', p_tag),
    headers := jsonb_build_object('Content-Type','application/json','x-hook', h), timeout_milliseconds := 20000);
exception when others then raise warning 'push: %', sqlerrm;
end $function$
;

CREATE OR REPLACE FUNCTION public.push_test()
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if not exists (select 1 from public.push_subs where user_id = auth.uid()) then return false; end if;
  perform public.push_send(auth.uid(), 'Жасмин: проверка', 'Уведомления работают.', 'Жасмин: тексеру', 'Хабарландырулар жұмыс істейді.', '', 'test'); return true;
end $function$
;

CREATE OR REPLACE FUNCTION public.reset_password(p_phone text, p_code text, p_password text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r public.reg_requests; uid uuid; conf timestamptz;
begin
  if length(coalesce(p_password,'')) < 6 then raise exception 'Password too short'; end if;
  select p.id, u.email_confirmed_at into uid, conf from public.profiles p join auth.users u on u.id = p.id where p.phone = p_phone and p.role = 'customer';
  if uid is null then return false; end if;
  -- Использованный код годится только пользователю, чей вход ещё не подтверждён
  select * into r from public.reg_requests
   where phone = p_phone and (status in ('pending','approved') or (status = 'used' and conf is null)) and created_at > now() - interval '40 minutes'
   order by id desc limit 1 for update;
  if not found or r.attempts >= 5 then return false; end if;
  if r.code <> p_code then
    update public.reg_requests set attempts = attempts + 1 where id = r.id;
    return false;
  end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = uid;
  update public.reg_requests set status = 'used' where id = r.id;
  return true;
end $function$
;

CREATE OR REPLACE FUNCTION public.save_push(p_endpoint text, p_p256dh text, p_auth text, p_lang text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null then raise exception 'Login required'; end if;
  if p_endpoint !~ '^https://([a-z0-9-]+\.)*(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)/' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100 then raise exception 'Invalid subscription'; end if;
  insert into public.push_subs (endpoint, user_id, p256dh, auth, lang) values (p_endpoint, auth.uid(), p_p256dh, p_auth, case when p_lang = 'kk' then 'kk' else 'ru' end)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang, created_at = now();
  delete from public.push_subs where user_id = auth.uid() and endpoint not in (select endpoint from public.push_subs where user_id = auth.uid() order by created_at desc limit 10);
end $function$
;

CREATE OR REPLACE FUNCTION public.verify_code(p_phone text, p_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end $function$
;

-- ---------- Триггеры ----------
create or replace trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
create or replace trigger order_status_sync after update of status on public.orders for each row execute function public.order_status_sync();
create or replace trigger debt_paid_sync after update of paid on public.debtors for each row execute function public.debt_paid_sync();
create or replace trigger link_history after insert on public.profiles for each row execute function public.link_history();
create or replace trigger push_reg after insert on public.reg_requests for each row execute function public.push_events();
create or replace trigger push_order_new after insert on public.orders for each row execute function public.push_events();
create or replace trigger push_order_upd after update of status on public.orders for each row execute function public.push_events();
create or replace trigger push_debt after insert on public.debtors for each row execute function public.push_events();
create or replace trigger push_rev_new after insert on public.reviews for each row execute function public.push_events();
create or replace trigger push_rev_upd after update of status on public.reviews for each row execute function public.push_events();

-- ---------- Права: кто что видит и меняет ----------
do $$ declare r record; begin
  for r in select unnest(array['profiles','reg_requests','products','promos','reviews','client_ads','orders','debtors','settings','sales_archive','client_book','push_config','push_subs']) t loop
    execute format('alter table public.%I enable row level security', r.t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', r.t);
  end loop;
  for r in select policyname p, tablename t from pg_policies where schemaname = 'public' loop execute format('drop policy %I on public.%I', r.p, r.t); end loop;
end $$;
create policy "products staff write" on public.products for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "products read" on public.products for select using (true);
create policy "orders staff update" on public.orders for update to authenticated using (public.is_staff());
create policy "orders read" on public.orders for select to authenticated using (user_id = auth.uid() or public.is_staff());
create policy "promos staff write" on public.promos for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "promos read" on public.promos for select using (true);
create policy "profile own or staff" on public.profiles for select to authenticated using (id = auth.uid() or public.is_staff());
create policy "ads seller delete" on public.client_ads for delete to authenticated using (public.is_seller());
create policy "ads seller update" on public.client_ads for update to authenticated using (public.is_seller()) with check (public.is_seller());
create policy "ads seller insert" on public.client_ads for insert to authenticated with check (public.is_seller() and user_id = auth.uid());
create policy "ads read" on public.client_ads for select using (true);
create policy "req staff update" on public.reg_requests for update to authenticated using (public.is_staff());
create policy "req staff read" on public.reg_requests for select to authenticated using (public.is_staff());
create policy "req insert" on public.reg_requests for insert to anon with check (true);
create policy "reviews own read" on public.reviews for select to authenticated using (user_id = auth.uid());
create policy "reviews insert" on public.reviews for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "reviews seller delete" on public.reviews for delete to authenticated using (public.is_seller());
create policy "reviews seller update" on public.reviews for update to authenticated using (public.is_seller()) with check (public.is_seller());
create policy "reviews staff read" on public.reviews for select to authenticated using (public.is_staff());
create policy "reviews approved read" on public.reviews for select using (status = 'approved');
create policy "debtors seller update" on public.debtors for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "debtors seller read" on public.debtors for select to authenticated using (public.is_staff());
create policy "debtors own read" on public.debtors for select to authenticated using (user_id = auth.uid());
create policy "debtors own insert" on public.debtors for insert to authenticated with check (user_id = auth.uid());
create policy "settings ui delete dev" on public.settings as restrictive for delete to authenticated using (key <> all (array['ui','stat_from']) or public.is_developer());
create policy "settings ui update dev" on public.settings as restrictive for update to authenticated using (key <> all (array['ui','stat_from']) or public.is_developer()) with check (key <> all (array['ui','stat_from']) or public.is_developer());
create policy "settings ui insert dev" on public.settings as restrictive for insert to authenticated with check (key <> all (array['ui','stat_from']) or public.is_developer());
create policy "settings staff write" on public.settings for all to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "settings read" on public.settings for select using (true);
create policy "sales archive staff read" on public.sales_archive for select to authenticated using (public.is_staff());
create policy "client book staff read" on public.client_book for select to authenticated using (public.is_staff());

grant usage on schema public to anon, authenticated, service_role;
grant select on public.products, public.promos, public.reviews, public.client_ads, public.settings to anon, authenticated;
grant insert (phone, name) on public.reg_requests to anon;
grant select on public.profiles, public.reg_requests, public.orders, public.debtors, public.sales_archive, public.client_book to authenticated;
grant insert, update, delete on public.products, public.promos, public.client_ads, public.settings to authenticated;
grant insert, delete on public.reviews to authenticated;
grant update (status) on public.reviews to authenticated;
grant update on public.reg_requests, public.orders to authenticated;
grant update (paid) on public.debtors to authenticated;
grant select, update on public.push_config to service_role;
grant select, delete on public.push_subs to service_role;

do $$ declare f text; begin
  for f in select p.oid::regprocedure from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('archive_debts','clear_db','create_order','debt_paid_sync','debt_reminders','drop_push',
      'handle_new_user','import_db','is_developer','is_seller','is_staff','jarr','link_history','mark_deferred','money','order_status_sync','push_events','push_send','push_test','reset_password','save_push','verify_code') loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated, service_role';
  end loop;
end $$;
grant execute on function public.verify_code(text, text), public.reset_password(text, text, text) to anon, authenticated;
grant execute on function public.archive_debts(bigint[]), public.clear_db(boolean, boolean, boolean), public.create_order(jsonb, text), public.drop_push(text), public.import_db(jsonb), public.is_developer(), public.is_seller(), public.is_staff(),
  public.mark_deferred(bigint, date, numeric), public.push_test(), public.save_push(text, text, text, text) to authenticated;
