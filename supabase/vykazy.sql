-- =====================================================================
--  Výkazy práce – doplnění databáze (spusťte jednou v Supabase:
--  SQL Editor -> New query -> vložit celý soubor -> Run).
--  Skript je možné spustit opakovaně, nic nesmaže.
-- =====================================================================

-- Fakturační údaje klienta a nastavení jeho šablony výkazu
alter table public.clients
  add column if not exists ico               text,
  add column if not exists dic               text,
  add column if not exists billing_address   text,
  add column if not exists billing_email     text,
  add column if not exists hourly_rate       numeric(10,2),
  add column if not exists report_lang       text not null default 'cs',
  add column if not exists report_note       text,
  add column if not exists show_work_reports boolean not null default false;

-- Hodinová sazba projektu (když se liší od sazby klienta)
alter table public.projects
  add column if not exists hourly_rate numeric(10,2);

-- Záznamy odvedené práce (výkaz) – vždy ke konkrétnímu projektu
create table if not exists public.work_entries (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.projects(id) on delete cascade,
  work_date   date not null default current_date,
  description text not null,
  hours       numeric(6,2) not null check (hours > 0),
  rate        numeric(10,2),             -- Kč/h; prázdné = bez ocenění
  created_by  uuid references auth.users(id) default auth.uid(),
  created_at  timestamptz not null default now()
);
create index if not exists work_entries_project_date_idx on public.work_entries(project_id, work_date);

-- Smí klient vidět své výkazy? (nastavuje administrátorka u klienta)
create or replace function public.client_shows_reports(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select show_work_reports from public.clients where id = c), false);
$$;

alter table public.work_entries enable row level security;
drop policy if exists work_admin on public.work_entries;
create policy work_admin on public.work_entries for all using (is_admin()) with check (is_admin());
drop policy if exists work_own on public.work_entries;
create policy work_own on public.work_entries for select
  using (project_client_id(project_id) = my_client_id() and client_shows_reports(my_client_id()));

-- Údaje dodavatelky do hlavičky výkazu (lze změnit v portálu: Nastavení)
insert into public.app_settings(key, value) values
  ('provider_name',  'Andrea Steigerová'),
  ('provider_email', 'an.steigerova@gmail.com'),
  ('provider_web',   'kreativnymarketecka.cz')
on conflict (key) do nothing;

-- Údaje dodavatelky (klíče provider_*) smí číst i klienti – potřebují je do exportu
drop policy if exists settings_provider_read on public.app_settings;
create policy settings_provider_read on public.app_settings for select
  to authenticated using (key like 'provider\_%');

grant select, insert, update, delete on public.work_entries to authenticated;
grant all on public.work_entries to service_role;
grant execute on function public.client_shows_reports(uuid) to authenticated, service_role;
