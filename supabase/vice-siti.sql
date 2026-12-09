-- =====================================================================
--  Více sociálních sítí u jednoho příspěvku (např. Facebook + Instagram)
--  Spusťte jednou v Supabase: SQL Editor -> New query -> vložit celý
--  soubor -> Run. Skript je možné spustit opakovaně, nic nesmaže.
-- =====================================================================

-- Seznam sítí příspěvku. Sloupec "network" zůstává a drží první (hlavní) síť,
-- aby fungovalo vše, co s ním počítá (např. e-maily).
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
