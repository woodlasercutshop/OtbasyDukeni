-- Домашний сервер. Общая часть базы: вход, очередь запросов, служебные данные.
-- Роли anon, authenticated и service_role создаёт программа установки.
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists auth;
create schema if not exists net;
create schema if not exists home;

create table if not exists home.kv (key text primary key, value text not null);

create table if not exists auth.users (
  id uuid primary key default gen_random_uuid(), email text not null unique, encrypted_password text not null default '',
  email_confirmed_at timestamptz, last_sign_in_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
-- Ключ продления входа: на диске лежит только его отпечаток.
create table if not exists auth.tokens (
  hash bytea primary key, user_id uuid not null references auth.users(id) on delete cascade, family uuid not null default gen_random_uuid(),
  used_at timestamptz, created_at timestamptz not null default now()
);
create index if not exists tokens_user on auth.tokens(user_id);
create or replace function auth.uid() returns uuid language sql stable set search_path = '' as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub', '')::uuid $$;

-- Очередь внутренних запросов: база просит сервер отправить уведомление.
create table if not exists net.queue (id bigint generated always as identity primary key, url text not null, body jsonb, headers jsonb, created_at timestamptz not null default now());
create or replace function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint
  language plpgsql volatile set search_path = '' as $$
declare n bigint;
begin
  insert into net.queue(url, body, headers) values (http_post.url, http_post.body, http_post.headers) returning id into n;
  perform pg_notify('home_net', ''); return n;
end $$;

revoke all on schema auth, net, home from public;
revoke execute on all functions in schema net from public;
grant usage on schema auth, extensions to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
