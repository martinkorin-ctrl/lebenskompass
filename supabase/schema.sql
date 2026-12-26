-- Im Supabase SQL Editor ausführen
create table if not exists public.devices (
  id uuid primary key,
  secret_hash text not null,
  subscription jsonb not null,
  timezone text not null,
  reminders jsonb not null default '[]',
  sent jsonb not null default '{}'
);
-- Kein Zugriff von außen: nur die Funktion (Service Role) liest und schreibt
alter table public.devices enable row level security;
