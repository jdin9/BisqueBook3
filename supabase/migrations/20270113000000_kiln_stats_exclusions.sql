-- Leave a fired kiln load out of the kiln stats (Kilns → Kiln health and the
-- firing counts), e.g. a firing that was ended early, or a "firing" logged
-- only to put a firing step on a batch of pieces. The pieces keep their
-- firing either way.
--   ended_early: not in the heating trend and averages; still counts as a
--                firing for the elements (the kiln did run).
--   not_real:    left out of everything.

alter table public.kiln_loads
  add column if not exists stats_excluded text
    check (stats_excluded is null or stats_excluded in ('ended_early', 'not_real'));

-- Fired loads can't be edited directly, so the owner and managers set this here.
create or replace function public.set_kiln_load_stats(p_load uuid, p_excluded text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid;
begin
  select l.collection_id into cid from public.kiln_loads l where l.id = p_load;
  if cid is null then
    raise exception 'Kiln load not found';
  end if;
  if not public.can_edit_collection(cid) then
    raise exception 'Only the studio''s owner and managers can change this';
  end if;
  if p_excluded is not null and p_excluded not in ('ended_early', 'not_real') then
    raise exception 'Unknown reason';
  end if;
  update public.kiln_loads set stats_excluded = p_excluded where id = p_load;
end;
$$;

revoke all on function public.set_kiln_load_stats(uuid, text) from public, anon;
grant execute on function public.set_kiln_load_stats(uuid, text) to authenticated;
