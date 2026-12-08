-- =====================================================================
--  Výkazy práce u příspěvků a jejich odsouhlasení klientem
--  Spusťte jednou v Supabase: SQL Editor -> New query -> vložit celý
--  soubor -> Run. Skript je možné spustit opakovaně, nic nesmaže.
--  (Předpokládá, že už byl spuštěn supabase/vykazy.sql.)
-- =====================================================================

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
