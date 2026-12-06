-- Clay colour comes from the catalog, set by admins, not from potters: "show
-- me this glaze on white clay" means any clay body marked white. The firing
-- results view now takes the colour from the piece's clay body, and the
-- potters' clay colour ticks go.

create or replace view public.firing_results with (security_invoker = true) as
select
  s.id as step_id,
  s.project_id,
  s.firing_id,
  s.happened_on,
  s.created_at,
  s.outcome_tags,
  s.result_colours,
  s.result_finishes,
  coalesce(cb.colours, '{}') as clay_colours,
  f.cone,
  f.atmosphere,
  f.kiln_type,
  p.clay_body_id,
  p.owner_id,
  p.title,
  p.status as project_status,
  (select count(*) from public.project_steps e
     join public.firings ef on ef.id = e.firing_id
     where e.project_id = s.project_id and e.kind = 'firing' and ef.firing_type = 'glaze'
       and (e.happened_on, e.created_at) < (s.happened_on, s.created_at))::int + 1 as glaze_firing_number,
  array(
    select l.glaze_id from public.project_steps l
    where l.project_id = s.project_id and l.kind = 'glaze'
      and (l.happened_on, l.created_at) < (s.happened_on, s.created_at)
    order by l.happened_on, l.created_at
  ) as glaze_ids,
  array(
    select distinct l.method from public.project_steps l
    where l.project_id = s.project_id and l.kind = 'glaze' and l.method is not null
      and (l.happened_on, l.created_at) < (s.happened_on, s.created_at)
  ) as layer_methods,
  array(
    select distinct t from public.project_steps l, unnest(l.techniques) t
    where l.project_id = s.project_id and l.kind = 'glaze'
      and (l.happened_on, l.created_at) < (s.happened_on, s.created_at)
  ) as layer_techniques,
  (select ph.url from public.step_photos ph where ph.step_id = s.id order by ph.position, ph.created_at limit 1) as photo_url
from public.project_steps s
join public.firings f on f.id = s.firing_id
join public.projects p on p.id = s.project_id
left join public.clay_bodies cb on cb.id = p.clay_body_id
where s.kind = 'firing' and f.firing_type = 'glaze';


alter table public.project_steps drop column clay_colours;
