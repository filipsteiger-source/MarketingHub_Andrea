-- =====================================================================
--  Logo / profilová fotka klienta a odhad pracnosti u příspěvku
--  Spusťte jednou v Supabase: SQL Editor -> New query -> vložit celý
--  soubor -> Run. Skript je možné spustit opakovaně, nic nesmaže.
-- =====================================================================

-- Logo nebo profilová fotka klienta (soubor v soukromém úložišti "media",
-- cesta <client_id>/logo/<soubor> – klient ji díky stávajícím pravidlům vidí)
alter table public.clients
  add column if not exists logo_path text;

-- Odhad pracnosti příspěvku v hodinách (skutečný čas se zapisuje do výkazu práce)
alter table public.posts
  add column if not exists estimate_hours numeric(6,2) check (estimate_hours is null or estimate_hours >= 0);
