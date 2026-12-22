create role anon nologin; create role authenticated nologin;
create schema auth; create schema storage;
create table auth.users (id uuid primary key default gen_random_uuid());
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name,'/') $$;
-- aviso-email.sql: pg_net e Vault de mentira, só registram a chamada
create schema if not exists vault;
create table vault.decrypted_secrets(name text, decrypted_secret text);
create schema if not exists net;
create table net.chamadas(url text, body jsonb);
create function net.http_post(url text, body jsonb, timeout_milliseconds int) returns bigint language sql
  as $$ insert into net.chamadas values (url, body); select 1::bigint $$;
