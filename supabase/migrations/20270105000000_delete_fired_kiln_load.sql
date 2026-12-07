-- Delete a kiln load that was already fired, e.g. one made while trying the
-- Mudroom out. The studio's owner and managers can do it. The firing comes off
-- every piece's timeline, unless the potter has added something of their own
-- to it (photos, notes, colours, finishes or outcomes other than the studio's
-- "ran"): those steps stay, no longer linked to the load. Its log, cones,
-- photos and notifications go with it.

create or replace function public.delete_kiln_load(p_load uuid)
returns table (removed integer, kept integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid;
  n_removed integer;
  n_kept integer;
begin
  select l.collection_id into cid from public.kiln_loads l where l.id = p_load;
  if cid is null then
    raise exception 'Kiln load not found';
  end if;
  if not public.can_edit_collection(cid) then
    raise exception 'Only the studio''s owner and managers can delete a load';
  end if;

  with gone as (
    delete from public.firings f
    where f.kiln_load_id = p_load
      and not exists (
        select 1 from public.project_steps s
        where s.firing_id = f.id
          and (
            exists (select 1 from public.step_photos ph where ph.step_id = s.id)
            or coalesce(btrim(s.notes), '') <> ''
            or coalesce(cardinality(s.result_colours), 0) > 0
            or coalesce(cardinality(s.result_finishes), 0) > 0
            or coalesce(cardinality(array_remove(s.outcome_tags, 'ran')), 0) > 0
          )
      )
    returning 1
  )
  select count(*) into n_removed from gone;

  select count(*) into n_kept from public.firings f where f.kiln_load_id = p_load;

  -- The kept firings lose their link to the load (on delete set null).
  delete from public.kiln_loads where id = p_load;

  return query select n_removed, n_kept;
end;
$$;

revoke all on function public.delete_kiln_load(uuid) from public, anon;
grant execute on function public.delete_kiln_load(uuid) to authenticated;
