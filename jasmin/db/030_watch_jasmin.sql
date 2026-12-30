-- Бот контроля сайтов имеет свою базу. Он спрашивает магазин через эту функцию.
-- Функция только читает. Ответ получает только тот, кто знает ключ. Ключ лежит в home.kv этого магазина.
insert into home.kv values ('bot_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict do nothing;
create or replace function home.watch_jasmin(p_arg text) returns jsonb language plpgsql stable set search_path = '' as $$
begin
  return jsonb_build_object(
    'staff', (select coalesce(jsonb_agg(jsonb_build_object('phone', phone, 'role', role)), '[]') from public.profiles where role in ('seller','developer')),
    'items', (select coalesce(jsonb_agg(z.j order by z.at), '[]') from (
      select created_at at, jsonb_build_object('kind', 'pay', 'key', 'pay:' || id, 'no', id::text, 'sum', total, 'at', created_at) j
        from public.orders where status = 'Ожидает проверки оплаты' and created_at > now() - interval '30 days'
      union all select created_at, jsonb_build_object('kind', 'code', 'key', 'code:' || id, 'no', id::text, 'at', created_at)
        from public.reg_requests where status = 'pending' and created_at > now() - interval '1 day') z));
end $$;
create or replace function public.bot_watch(p_key text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if p_key is null or p_key is distinct from (select value from home.kv where key = 'bot_key') then return null; end if;
  return home.watch_jasmin('');
end $$;
revoke execute on all functions in schema home from public;
revoke execute on function public.bot_watch(text) from public;
grant execute on function public.bot_watch(text) to anon;
