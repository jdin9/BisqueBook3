-- Problems found when unloading a kiln: a piece's glaze ran, it stuck to a
-- kiln shelf or a cookie, damaged a shelf, cracked or blew up. The studio's
-- owner and managers flag them per piece on a fired load. The potter sees
-- them on their project. "Glaze ran" also tags the piece's firing as ran, so
-- it counts in the catalogue's outcome filter and on glaze pages. Taking the
-- flag off takes that tag off again, but never a "ran" the potter set.

alter table public.kiln_load_items
  add column problems text[] not null default '{}'
    check (problems <@ array['ran', 'stuck_shelf', 'stuck_cookie', 'shelf_damaged', 'cracked', 'exploded']),
  add column problem_note text check (problem_note is null or char_length(problem_note) <= 300),
  add column problems_by uuid references public.profiles (id) on delete set null,
  add column problems_at timestamptz;

create or replace function public.set_kiln_load_problems(p_load uuid, p_project uuid, p_problems text[], p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.kiln_loads;
  v text[] := array(
    select x from unnest(array['ran', 'stuck_shelf', 'stuck_cookie', 'shelf_damaged', 'cracked', 'exploded']) with ordinality a(x, o)
    where x = any (coalesce(p_problems, '{}')) order by o);
  note text := nullif(left(btrim(coalesce(p_note, '')), 300), '');
  old text[];
begin
  select * into l from public.kiln_loads where id = p_load;
  if l.id is null or not public.can_edit_collection(l.collection_id) then
    raise exception 'Only the studio''s owner and managers can report problems' using errcode = '42501';
  end if;
  if l.status <> 'fired' then
    raise exception 'Report problems once the load has been fired' using errcode = '22023';
  end if;

  select i.problems into old from public.kiln_load_items i where i.load_id = p_load and i.project_id = p_project;

  update public.kiln_load_items
  set problems = v, problem_note = note,
      problems_by = case when cardinality(v) > 0 or note is not null then (select auth.uid()) end,
      problems_at = case when cardinality(v) > 0 or note is not null then now() end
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

revoke all on function public.set_kiln_load_problems(uuid, uuid, text[], text) from public;
grant execute on function public.set_kiln_load_problems(uuid, uuid, text[], text) to authenticated;
