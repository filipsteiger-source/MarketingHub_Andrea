-- =====================================================================
--  Automatické připomínky před publikací (spouští se každých 30 minut)
--  Před spuštěním nahraďte 3 hodnoty v ostrých závorkách:
--    <PROJECT_REF>  – část adresy projektu, např. abcdefgh (z https://abcdefgh.supabase.co)
--    <ANON_KEY>     – anon/publishable klíč (stejný jako v js/config.js)
--    <CRON_SECRET>  – stejný náhodný řetězec, jaký jste uložili do Secrets edge funkcí
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('pripominky-prispevku')
where exists (select 1 from cron.job where jobname = 'pripominky-prispevku');

select cron.schedule(
  'pripominky-prispevku',
  '*/30 * * * *',
  $$
  select net.http_post(
    url     := 'https://<PROJECT_REF>.supabase.co/functions/v1/notify',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer <ANON_KEY>',
      'x-cron-secret', '<CRON_SECRET>'
    ),
    body    := '{"type":"reminders"}'::jsonb
  );
  $$
);
