-- Kiln loads: how full the kiln was (for firings whose pieces aren't all on
-- the site), firing an empty load, a shut-off whose day is known but not its
-- time (a kiln sitter that dropped overnight), and photos with a piece's
-- problem report.

alter table public.kiln_loads
  add column fullness smallint check (fullness between 0 and 100);

alter table public.kiln_load_events
  add column time_unknown boolean not null default false;

create or replace function public.set_kiln_load_fullness(p_load uuid, p_fullness smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := public.kiln_load_collection(p_load);
begin
  if cid is null or not public.can_edit_collection(cid) then
    raise exception 'Only the studio''s owner and managers can change this' using errcode = '42501';
  end if;
  if p_fullness is not null and (p_fullness < 0 or p_fullness > 100) then
    raise exception 'Fullness is a percentage' using errcode = '22023';
  end if;
  update public.kiln_loads set fullness = p_fullness where id = p_load;
end;
$$;

revoke all on function public.set_kiln_load_fullness(uuid, smallint) from public;
grant execute on function public.set_kiln_load_fullness(uuid, smallint) to authenticated;

-- Same as before, but a load with none of its pieces on the site can be fired.
create or replace function public.fire_kiln_load(p_load uuid, p_fired_on date)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.kiln_loads;
  it record;
  fid uuid;
  n int := 0;
begin
  select * into l from public.kiln_loads where id = p_load for update;
  if l.id is null or not public.can_edit_collection(l.collection_id) then
    raise exception 'Only the studio''s owner and managers can fire its kiln loads' using errcode = '42501';
  end if;
  if l.status <> 'loading' then
    raise exception 'This load has already been fired' using errcode = '22023';
  end if;
  if p_fired_on is null or p_fired_on > current_date + 1 or p_fired_on < date '2000-01-01' then
    raise exception 'Choose the day it was fired' using errcode = '22023';
  end if;

  delete from public.kiln_load_items i
  where i.load_id = l.id and not public.project_in_studio(i.project_id, l.collection_id);

  for it in
    select i.project_id, p.owner_id
    from public.kiln_load_items i join public.projects p on p.id = i.project_id
    where i.load_id = l.id
  loop
    insert into public.firings (created_by, firing_type, cone, temperature, temperature_unit, atmosphere,
                                kiln_type, schedule_notes, kiln_load_id)
    values (it.owner_id, l.firing_type, l.cone, l.temperature, l.temperature_unit, l.atmosphere,
            l.kiln_type, l.schedule_notes, l.id)
    returning id into fid;
    insert into public.project_steps (project_id, kind, happened_on, firing_id)
    values (it.project_id, 'firing', p_fired_on, fid);
    n := n + 1;
  end loop;

  update public.kiln_loads
  set status = 'fired', fired_on = p_fired_on, fired_by = (select auth.uid())
  where id = l.id;
  return n;
end;
$$;

-- Photos with a problem report (storage paths in the photos bucket).
alter table public.kiln_load_items
  add column problem_photos text[] not null default '{}';

drop function public.set_kiln_load_problems(uuid, uuid, text[], text);

create or replace function public.set_kiln_load_problems(p_load uuid, p_project uuid, p_problems text[], p_note text, p_photos text[] default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.kiln_loads;
  v text[] := array(
    select x from unnest(array['ran', 'spat', 'stuck_shelf', 'stuck_cookie', 'cracked', 'exploded']) with ordinality a(x, o)
    where x = any (coalesce(p_problems, '{}')) order by o);
  note text := nullif(left(btrim(coalesce(p_note, '')), 300), '');
  photos text[] := array(
    select distinct x from unnest(coalesce(p_photos, '{}')) x
    where x ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$');
  old text[];
begin
  select * into l from public.kiln_loads where id = p_load;
  if l.id is null or not public.can_edit_collection(l.collection_id) then
    raise exception 'Only the studio''s owner and managers can report problems' using errcode = '42501';
  end if;
  if cardinality(photos) > 6 then
    raise exception 'Up to 6 photos per piece' using errcode = '54000';
  end if;
  if l.status <> 'fired' then
    raise exception 'Report problems once the load has been fired' using errcode = '22023';
  end if;

  select i.problems into old from public.kiln_load_items i where i.load_id = p_load and i.project_id = p_project;

  update public.kiln_load_items
  set problems = v, problem_note = note, problem_photos = photos,
      problems_by = case when cardinality(v) > 0 or note is not null or cardinality(photos) > 0 then (select auth.uid()) end,
      problems_at = case when cardinality(v) > 0 or note is not null or cardinality(photos) > 0 then now() end
  where load_id = p_load and project_id = p_project;
  if not found then
    raise exception 'That piece isn''t in this load' using errcode = '22023';
  end if;

  -- "Glaze ran" newly flagged: tag the piece's firing (the step this load made).
  -- Flag taken off: take the tag off again.
  if 'ran' = any (v) and not ('ran' = any (old)) then
    update public.project_steps s
    set outcome_tags = s.outcome_tags || array['ran']
    from public.firings f
    where f.id = s.firing_id and f.kiln_load_id = p_load and s.project_id = p_project
      and not ('ran' = any (s.outcome_tags));
  elsif 'ran' = any (old) and not ('ran' = any (v)) then
    update public.project_steps s
    set outcome_tags = array_remove(s.outcome_tags, 'ran')
    from public.firings f
    where f.id = s.firing_id and f.kiln_load_id = p_load and s.project_id = p_project;
  end if;
end;
$$;

revoke all on function public.set_kiln_load_problems(uuid, uuid, text[], text, text[]) from public;
grant execute on function public.set_kiln_load_problems(uuid, uuid, text[], text, text[]) to authenticated;
