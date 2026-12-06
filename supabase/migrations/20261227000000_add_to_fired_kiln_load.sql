-- Adding pieces to a kiln load after it was fired (forgot to tick them while
-- loading). Each one gets the firing on its timeline, dated the day the load
-- was fired, just as if it had been in the load when it was fired.

create or replace function public.add_to_fired_kiln_load(p_load uuid, p_projects uuid[])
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
    raise exception 'Only the studio''s owner and managers can add to its kiln loads' using errcode = '42501';
  end if;
  if l.status <> 'fired' then
    raise exception 'This load hasn''t been fired yet' using errcode = '22023';
  end if;
  if cardinality(coalesce(p_projects, '{}')) > 500 then
    raise exception 'Up to 500 pieces at a time' using errcode = '54000';
  end if;

  for it in
    select p.id as project_id, p.owner_id
    from public.projects p
    where p.id = any (p_projects)
      and public.project_in_studio(p.id, l.collection_id)
      and not exists (select 1 from public.kiln_load_items i where i.load_id = l.id and i.project_id = p.id)
  loop
    insert into public.kiln_load_items (load_id, project_id, added_by)
    values (l.id, it.project_id, (select auth.uid()));
    insert into public.firings (created_by, firing_type, cone, temperature, temperature_unit, atmosphere,
                                kiln_type, schedule_notes, kiln_load_id)
    values (it.owner_id, l.firing_type, l.cone, l.temperature, l.temperature_unit, l.atmosphere,
            l.kiln_type, l.schedule_notes, l.id)
    returning id into fid;
    insert into public.project_steps (project_id, kind, happened_on, firing_id)
    values (it.project_id, 'firing', l.fired_on, fid);
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke all on function public.add_to_fired_kiln_load(uuid, uuid[]) from public;
grant execute on function public.add_to_fired_kiln_load(uuid, uuid[]) to authenticated;
