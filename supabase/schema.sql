-- Bereits im Projekt "Lebenskompass" ausgeführt (nur zur Dokumentation)
create table public.devices (
  id uuid primary key,
  secret_hash text not null,
  subscription jsonb not null,
  timezone text not null,
  reminders jsonb not null default '[]',
  sent jsonb not null default '{}'
);
create table public.config (key text primary key, value jsonb not null);
alter table public.devices enable row level security;
alter table public.config enable row level security;
revoke all on public.devices, public.config from anon, authenticated;
insert into public.config values ('cron_secret', to_jsonb(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')));
create extension if not exists pg_cron;
create extension if not exists pg_net;
