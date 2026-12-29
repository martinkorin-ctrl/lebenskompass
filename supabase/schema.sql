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

-- Synchronisation: ein verschlüsselter Block je Konto
create table public.sync (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  version bigint not null,
  iv text not null,
  data text not null check (length(data) < 8000000),
  updated_at timestamptz not null default now()
);
alter table public.sync enable row level security;
revoke all on public.sync from anon, authenticated;
grant select, insert, update on public.sync to authenticated;
create policy "eigene lesen" on public.sync for select to authenticated using ((select auth.uid()) = user_id);
create policy "eigene anlegen" on public.sync for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "eigene aendern" on public.sync for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Nur ein Konto: sobald eines bestätigt ist, werden weitere Registrierungen abgelehnt
create function public.only_one_account() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from auth.users where email_confirmed_at is not null) then
    raise exception 'Registrierung ist geschlossen';
  end if;
  return new;
end $$;
revoke execute on function public.only_one_account() from public, anon, authenticated;
create trigger only_one_account before insert on auth.users for each row execute function public.only_one_account();
