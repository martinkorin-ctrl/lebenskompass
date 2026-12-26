-- NACH dem Bereitstellen der Funktion ausführen. Beide Platzhalter ersetzen.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('innehalten-erinnerungen', '* * * * *', $$
  select net.http_post(
    url := 'https://DEINPROJEKT.supabase.co/functions/v1/reminders',
    headers := '{"Content-Type":"application/json","x-cron-secret":"DEIN_CRON_SECRET"}'::jsonb,
    body := '{"action":"tick"}'::jsonb
  );
$$);
