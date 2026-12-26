-- Ruft die Funktion jede Minute auf; das Geheimnis kommt aus der Tabelle "config"
select cron.schedule('lebenskompass-erinnerungen', '* * * * *', $$
  select net.http_post(
    url := 'https://ydrqffusbmqzfeamwjjl.supabase.co/functions/v1/reminders',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-secret', (select value #>> '{}' from public.config where key = 'cron_secret')),
    body := '{"action":"tick"}'::jsonb
  );
$$);
