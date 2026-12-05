-- "Would you repeat it?" is removed: how a glaze looks is in the eye of the
-- beholder. The firing results view is rebuilt without it.

drop view public.firing_results;

alter table public.project_steps drop column would_repeat;

create view public.firing_results with (security_invoker = true) as
select
  s.id as step_id,
  s.project_id,
  s.firing_id,
  s.happened_on,
  s.outcome_tags,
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
