-- 1. Projects are public while they're in progress, labelled "Work in progress".
-- 2. Firing results: each glaze firing is a result of every glaze layer logged
--    before it on the piece. A reglaze (new layers, then another glaze firing)
--    is a new result on top of the earlier one, and both count.

create or replace function public.can_view_project(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = pid and (p.owner_id = (select auth.uid()) or p.visibility = 'public')
  );
$$;

create or replace function public.can_view_firing(fid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.firings f where f.id = fid and f.created_by = (select auth.uid())
  ) or exists (
    select 1 from public.project_steps s
    join public.projects p on p.id = s.project_id
    where s.firing_id = fid and p.visibility = 'public'
  );
$$;

drop policy "Completed public projects are public; creators see their own" on public.projects;
create policy "Public projects are public; creators see their own"
  on public.projects for select
  using (owner_id = (select auth.uid()) or visibility = 'public');

-- Newest activity first in the gallery (adding a step touches the project).
create index projects_recent_idx on public.projects (updated_at desc) where visibility = 'public';

-- One row per glaze firing: the glazes on the piece at that firing, in the
-- order they were applied. Timeline order is the date, then when it was logged.
-- security_invoker: rows follow the same privacy rules as the projects.
create view public.firing_results with (security_invoker = true) as
select
  s.id as step_id,
  s.project_id,
  s.firing_id,
  s.happened_on,
  s.outcome_tags,
  s.would_repeat,
  (select count(*) from public.project_steps e
     join public.firings ef on ef.id = e.firing_id
     where e.project_id = s.project_id and e.kind = 'firing' and ef.firing_type = 'glaze'
       and (e.happened_on, e.created_at) < (s.happened_on, s.created_at))::int + 1 as glaze_firing_number,
  array(
    select l.glaze_id from public.project_steps l
    where l.project_id = s.project_id and l.kind = 'glaze'
      and (l.happened_on, l.created_at) < (s.happened_on, s.created_at)
    order by l.happened_on, l.created_at
  ) as glaze_ids
from public.project_steps s
join public.firings f on f.id = s.firing_id
where s.kind = 'firing' and f.firing_type = 'glaze';

grant select on public.firing_results to anon, authenticated;
