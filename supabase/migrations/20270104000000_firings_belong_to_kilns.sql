-- A studio's firings belong to its kilns: "Bisque, cone 04" on the big kiln,
-- "Glaze, cone 6" on the test kiln. A firing with no kiln can run in any of
-- them. Starting a load from a firing puts it in that firing's kiln.

alter table public.collection_firings
  add column kiln_id uuid references public.studio_kilns (id) on delete set null;
create index collection_firings_kiln_idx on public.collection_firings (kiln_id);

-- The kiln has to be one of the same studio's.
create or replace function public.check_firing_kiln()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kiln_id is not null and not exists (
    select 1 from public.studio_kilns k where k.id = new.kiln_id and k.collection_id = new.collection_id
  ) then
    raise exception 'That kiln belongs to another studio.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger collection_firings_check_kiln before insert or update of kiln_id, collection_id on public.collection_firings
  for each row execute function public.check_firing_kiln();

-- A studio with exactly one kiln: its firings are that kiln's.
update public.collection_firings f set kiln_id = k.id
from public.studio_kilns k
where k.collection_id = f.collection_id and f.kiln_id is null
  and (select count(*) from public.studio_kilns k2 where k2.collection_id = f.collection_id and not k2.retired) = 1
  and not k.retired;
