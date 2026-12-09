-- =====================================================================
--  Marketingový portál – databázové schéma pro Supabase (PostgreSQL)
--  Spusťte celý soubor v Supabase: SQL Editor -> New query -> Run.
--  Skript je možné spustit opakovaně (je idempotentní).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
--  Tabulky
-- ---------------------------------------------------------------------

-- Klienti (zakázky)
create table if not exists public.clients (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null,
  company               text,
  contact_person        text,
  phone                 text,
  color                 text default '#6366f1',
  notification_emails   text[] not null default '{}',
  notify_new_post       boolean not null default true,   -- nový příspěvek ke schválení
  notify_reminder       boolean not null default true,   -- připomínka před publikací
  notify_status_change  boolean not null default true,   -- změna stavu příspěvku
  notes                 text,
  archived              boolean not null default false,
  created_at            timestamptz not null default now()
);

-- Uživatelské profily (1:1 k auth.users)
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  email       text,
  role        text not null default 'client' check (role in ('admin','client')),
  client_id   uuid references public.clients(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- Projekty (kampaně) klienta
create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients(id) on delete cascade,
  name        text not null,
  description text,
  status      text not null default 'active' check (status in ('planned','active','paused','done')),
  start_date  date,
  end_date    date,
  budget      numeric(12,2),
  created_at  timestamptz not null default now()
);

-- Mediaplány
create table if not exists public.media_plans (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references public.projects(id) on delete cascade,
  title        text not null,
  period_start date,
  period_end   date,
  goals        text,
  target_group text,
  channels     text[] not null default '{}',
  budget       numeric(12,2),
  kpi          text,
  notes        text,
  created_at   timestamptz not null default now()
);

-- Příspěvky (obsahový kalendář)
create table if not exists public.posts (
  id            uuid primary key default gen_random_uuid(),
  project_id    uuid not null references public.projects(id) on delete cascade,
  media_plan_id uuid references public.media_plans(id) on delete set null,
  title         text not null,
  content       text,
  hashtags      text,
  network       text not null default 'instagram'
                check (network in ('facebook','instagram','tiktok','linkedin','youtube','x','pinterest','other')),
  format        text not null default 'post'
                check (format in ('post','story','reel','carousel','video','event','ad','other')),
  scheduled_at  timestamptz,
  status        text not null default 'draft'
                check (status in ('idea','draft','review','approved','scheduled','published','rejected')),
  media         jsonb not null default '[]',   -- [{path, name, type, size}]
  reminder_sent_at timestamptz,
  created_by    uuid references auth.users(id) default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists posts_scheduled_idx on public.posts(scheduled_at);
create index if not exists posts_project_idx   on public.posts(project_id);

-- Komentáře k příspěvkům (komunikace admin <-> klient)
create table if not exists public.post_comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  author_id  uuid references auth.users(id) default auth.uid(),
  author_name text,
  body       text not null,
  created_at timestamptz not null default now()
);

-- Globální nastavení (např. e-mail administrátorky pro notifikace)
create table if not exists public.app_settings (
  key   text primary key,
  value text
);
insert into public.app_settings(key, value) values
  ('admin_notification_email', 'an.steigerova@gmail.com'),  -- lze změnit v portálu: Nastavení
  ('sender_name', 'Marketingový portál'),
  ('reminder_hours', '24')
on conflict (key) do nothing;

-- Log odeslaných e-mailů
create table if not exists public.notification_log (
  id         bigint generated always as identity primary key,
  post_id    uuid references public.posts(id) on delete set null,
  kind       text,
  recipients text[],
  ok         boolean,
  error      text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
--  Pomocné funkce
-- ---------------------------------------------------------------------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_client_id() returns uuid
language sql stable security definer set search_path = public as $$
  select client_id from public.profiles where id = auth.uid();
$$;

create or replace function public.project_client_id(p uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select client_id from public.projects where id = p;
$$;

-- Nový uživatel -> profil. První uživatel v systému se stane administrátorem.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, full_name, role, client_id)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
    case when not exists(select 1 from public.profiles where role='admin') then 'admin' else 'client' end,
    nullif(new.raw_user_meta_data->>'client_id','')::uuid
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts
  for each row execute function public.touch_updated_at();

-- Klient smí měnit jen stav příspěvku (schválit / vrátit k úpravě) – přes tuto funkci.
create or replace function public.client_review_post(p_post uuid, p_status text, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid;
begin
  if p_status not in ('approved','rejected') then
    raise exception 'Neplatný stav';
  end if;
  select pr.client_id into v_client from posts po join projects pr on pr.id = po.project_id where po.id = p_post;
  if v_client is null or (v_client <> my_client_id() and not is_admin()) then
    raise exception 'Přístup odepřen';
  end if;
  update posts set status = p_status where id = p_post;
  if coalesce(trim(p_comment),'') <> '' then
    insert into post_comments(post_id, body, author_name)
    values (p_post, p_comment, (select full_name from profiles where id = auth.uid()));
  end if;
end $$;

-- ---------------------------------------------------------------------
--  Row Level Security – klient vidí jen svá data, admin vše
-- ---------------------------------------------------------------------
alter table public.clients          enable row level security;
alter table public.profiles         enable row level security;
alter table public.projects         enable row level security;
alter table public.media_plans      enable row level security;
alter table public.posts            enable row level security;
alter table public.post_comments    enable row level security;
alter table public.app_settings     enable row level security;
alter table public.notification_log enable row level security;

-- clients
drop policy if exists clients_admin on public.clients;
create policy clients_admin on public.clients for all using (is_admin()) with check (is_admin());
drop policy if exists clients_own on public.clients;
create policy clients_own on public.clients for select using (id = my_client_id());

-- profiles
drop policy if exists profiles_admin on public.profiles;
create policy profiles_admin on public.profiles for all using (is_admin()) with check (is_admin());
drop policy if exists profiles_self on public.profiles;
create policy profiles_self on public.profiles for select using (id = auth.uid());

-- projects
drop policy if exists projects_admin on public.projects;
create policy projects_admin on public.projects for all using (is_admin()) with check (is_admin());
drop policy if exists projects_own on public.projects;
create policy projects_own on public.projects for select using (client_id = my_client_id());

-- media_plans
drop policy if exists plans_admin on public.media_plans;
create policy plans_admin on public.media_plans for all using (is_admin()) with check (is_admin());
drop policy if exists plans_own on public.media_plans;
create policy plans_own on public.media_plans for select using (project_client_id(project_id) = my_client_id());

-- posts (klient vidí jen svoje a nevidí nápady 'idea')
drop policy if exists posts_admin on public.posts;
create policy posts_admin on public.posts for all using (is_admin()) with check (is_admin());
drop policy if exists posts_own on public.posts;
create policy posts_own on public.posts for select
  using (project_client_id(project_id) = my_client_id() and status <> 'idea');

-- post_comments
drop policy if exists comments_admin on public.post_comments;
create policy comments_admin on public.post_comments for all using (is_admin()) with check (is_admin());
drop policy if exists comments_own_select on public.post_comments;
create policy comments_own_select on public.post_comments for select
  using (exists (select 1 from posts p where p.id = post_id and project_client_id(p.project_id) = my_client_id()));
drop policy if exists comments_own_insert on public.post_comments;
create policy comments_own_insert on public.post_comments for insert
  with check (author_id = auth.uid() and exists (
    select 1 from posts p where p.id = post_id and project_client_id(p.project_id) = my_client_id()));

-- app_settings, notification_log – jen admin
drop policy if exists settings_admin on public.app_settings;
create policy settings_admin on public.app_settings for all using (is_admin()) with check (is_admin());
drop policy if exists log_admin on public.notification_log;
create policy log_admin on public.notification_log for select using (is_admin());

-- Interní poznámky k příspěvkům – samostatná tabulka, kterou vidí jen admin
create table if not exists public.post_notes (
  post_id uuid primary key references public.posts(id) on delete cascade,
  note    text
);
alter table public.post_notes enable row level security;
drop policy if exists post_notes_admin on public.post_notes;
create policy post_notes_admin on public.post_notes for all using (is_admin()) with check (is_admin());

-- ---------------------------------------------------------------------
--  Úložiště médií (fotky, videa) – soukromý bucket "media"
--  Cesta souboru: <client_id>/<post_id>/<soubor>
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)   -- 50 MB (limit free tarifu)
on conflict (id) do nothing;

drop policy if exists media_admin on storage.objects;
create policy media_admin on storage.objects for all
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());

drop policy if exists media_client_read on storage.objects;
create policy media_client_read on storage.objects for select
  using (bucket_id = 'media' and (storage.foldername(name))[1] = public.my_client_id()::text);

-- ---------------------------------------------------------------------
--  Zpřístupnění tabulek pro Data API (nové projekty Supabase je
--  nepovolují automaticky). Kdo co vidí, dál řídí pravidla RLS výše.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;

-- ---------------------------------------------------------------------
--  Výkazy práce (stejný obsah jako supabase/vykazy.sql)
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
--  Výkazy u příspěvků a odsouhlasení klientem (stejné jako supabase/vykazy-schvalovani.sql)
-- ---------------------------------------------------------------------
-- Záznam práce může patřit ke konkrétnímu příspěvku a klient ho může odsouhlasit
alter table public.work_entries
  add column if not exists post_id          uuid references public.posts(id) on delete set null,
  add column if not exists approved_at      timestamptz,
  add column if not exists approved_by_name text;
create index if not exists work_entries_post_idx on public.work_entries(post_id);

-- Klient vidí výkazy svých příspěvků vždy (aby je mohl odsouhlasit),
-- ostatní své výkazy jen když mu to administrátorka povolí
drop policy if exists work_own on public.work_entries;
create policy work_own on public.work_entries for select
  using (project_client_id(project_id) = my_client_id()
         and (client_shows_reports(my_client_id()) or post_id is not null));

-- Odsouhlasení výkazu navázaného na příspěvek (klient smí jen u svých příspěvků)
create or replace function public.client_approve_post_work(p_post uuid) returns integer
language plpgsql security definer set search_path = public as $$
declare v_client uuid; n integer;
begin
  select pr.client_id into v_client from posts po join projects pr on pr.id = po.project_id
   where po.id = p_post and (po.status <> 'idea' or is_admin());
  if v_client is null or (v_client <> my_client_id() and not is_admin()) then
    raise exception 'Přístup odepřen';
  end if;
  update work_entries
     set approved_at = now(), approved_by_name = (select full_name from profiles where id = auth.uid())
   where post_id = p_post and approved_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- Schválení příspěvku klientem – nově s volbou „odsouhlasit i výkaz práce“
drop function if exists public.client_review_post(uuid, text, text);
create or replace function public.client_review_post(p_post uuid, p_status text, p_comment text default null, p_approve_work boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare v_client uuid;
begin
  if p_status not in ('approved','rejected') then
    raise exception 'Neplatný stav';
  end if;
  select pr.client_id into v_client from posts po join projects pr on pr.id = po.project_id where po.id = p_post;
  if v_client is null or (v_client <> my_client_id() and not is_admin()) then
    raise exception 'Přístup odepřen';
  end if;
  update posts set status = p_status where id = p_post;
  if coalesce(trim(p_comment),'') <> '' then
    insert into post_comments(post_id, body, author_name)
    values (p_post, p_comment, (select full_name from profiles where id = auth.uid()));
  end if;
  if p_status = 'approved' and p_approve_work then
    perform client_approve_post_work(p_post);
  end if;
end $$;

grant execute on function public.client_approve_post_work(uuid) to authenticated, service_role;
grant execute on function public.client_review_post(uuid, text, text, boolean) to authenticated, service_role;

-- ---------------------------------------------------------------------
--  Logo klienta a odhad pracnosti příspěvku (stejné jako supabase/klienti-logo-odhad.sql)
-- ---------------------------------------------------------------------
alter table public.clients
  add column if not exists logo_path text;
alter table public.posts
  add column if not exists estimate_hours numeric(6,2) check (estimate_hours is null or estimate_hours >= 0);

-- =====================================================================
--  Více sociálních sítí u jednoho příspěvku (stejné jako supabase/vice-siti.sql)
-- =====================================================================
alter table public.posts
  add column if not exists networks text[] not null default '{}';

-- Povolené hodnoty (stejné jako u sloupce network)
alter table public.posts drop constraint if exists posts_networks_check;
alter table public.posts add constraint posts_networks_check
  check (networks <@ array['facebook','instagram','tiktok','linkedin','youtube','x','pinterest','other']::text[]);

-- Převod stávajících příspěvků: každý dostane svou dosavadní síť
update public.posts set networks = array[network] where cardinality(networks) = 0;

-- Sloupce network a networks se drží v souladu automaticky
create or replace function public.posts_sync_networks() returns trigger
language plpgsql as $$
begin
  -- starší verze aplikace mění jen "network" -> převzít do seznamu
  if tg_op = 'UPDATE' and new.network is distinct from old.network and new.networks is not distinct from old.networks then
    new.networks := array[new.network];
  elsif new.networks is null or cardinality(new.networks) = 0 then
    new.networks := array[new.network];
  else
    new.network := new.networks[1];
  end if;
  return new;
end $$;

drop trigger if exists posts_sync_networks on public.posts;
create trigger posts_sync_networks before insert or update on public.posts
  for each row execute function public.posts_sync_networks();
