-- Pieces logged after the fact still show in the catalogue:
-- 1. A piece shows with its main photo: the one the potter picked, else the
--    last photo uploaded. (A reglazed piece's earlier firings keep their own
--    photo, or the one just before them.)
-- 2. A piece's first glaze firing with no layers dated before it (the layers
--    were dated later) takes the layers logged before the next glaze firing.

create or replace view public.catalogue_items with (security_invoker = true) as
select
  r.step_id, r.project_id, r.firing_id, r.happened_on, r.created_at,
  r.outcome_tags, r.result_colours, r.result_finishes, r.clay_colours,
  r.cone, r.atmosphere, r.kiln_type, r.clay_body_id, r.owner_id, r.title,
  r.project_status, r.glaze_firing_number,
  case when cardinality(r.glaze_ids) > 0 or r.glaze_firing_number > 1 then r.glaze_ids
  else array(
    select l.glaze_id from public.project_steps l
    where l.project_id = r.project_id and l.kind = 'glaze'
      and not exists (
        select 1 from public.project_steps n join public.firings nf on nf.id = n.firing_id
        where n.project_id = r.project_id and n.kind = 'firing' and nf.firing_type = 'glaze' and n.id <> r.step_id
          and (n.happened_on, n.created_at) < (l.happened_on, l.created_at)
      )
    order by l.happened_on, l.created_at
  ) end as glaze_ids,
  r.layer_methods, r.layer_techniques,
  case
    when not exists (
      select 1 from public.project_steps n join public.firings nf on nf.id = n.firing_id
      where n.project_id = r.project_id and n.kind = 'firing' and nf.firing_type = 'glaze'
        and (n.happened_on, n.created_at) > (r.happened_on, r.created_at)
    ) then (
      -- The latest glaze firing: the piece's main photo.
      select x.url from public.step_photos x join public.projects xp on xp.id = x.project_id
      where x.project_id = r.project_id
      order by (x.id = xp.hero_photo_id) desc, x.created_at desc
      limit 1
    )
    else coalesce(r.photo_url, (
      select x.url
      from public.step_photos x
      join public.project_steps xs on xs.id = x.step_id
      where x.project_id = r.project_id
        and (xs.happened_on, xs.created_at) <= (r.happened_on, r.created_at)
      order by xs.happened_on desc, xs.created_at desc, x.position
      limit 1
    ))
  end as photo_url,
  'fired'::text as stage
from public.firing_results r
union all
select
  s.id as step_id,
  p.id as project_id,
  null::uuid as firing_id,
  s.happened_on,
  s.created_at,
  '{}'::text[] as outcome_tags,
  '{}'::text[] as result_colours,
  '{}'::text[] as result_finishes,
  coalesce(cb.colours, '{}') as clay_colours,
  null::text as cone,
  null::public.atmosphere as atmosphere,
  null::public.kiln_type as kiln_type,
  p.clay_body_id,
  p.owner_id,
  p.title,
  p.status as project_status,
  0 as glaze_firing_number,
  array(
    select l.glaze_id from public.project_steps l
    where l.project_id = p.id and l.kind = 'glaze'
    order by l.happened_on, l.created_at
  ) as glaze_ids,
  array(
    select distinct l.method from public.project_steps l
    where l.project_id = p.id and l.kind = 'glaze' and l.method is not null
  ) as layer_methods,
  array(
    select distinct t from public.project_steps l, unnest(l.techniques) t
    where l.project_id = p.id and l.kind = 'glaze'
  ) as layer_techniques,
  ph.url as photo_url,
  case
    when exists (select 1 from public.project_steps g where g.project_id = p.id and g.kind = 'glaze') then 'glazed'
    when exists (
      select 1 from public.project_steps b join public.firings bf on bf.id = b.firing_id
      where b.project_id = p.id and b.kind = 'firing' and bf.firing_type = 'bisque'
    ) then 'bisqued'
    else 'greenware'
  end as stage
from public.projects p
join lateral (
  select x.step_id, x.url
  from public.step_photos x
  join public.project_steps xs on xs.id = x.step_id
  where x.project_id = p.id
  order by (x.id = p.hero_photo_id) desc, x.created_at desc, xs.happened_on desc, x.position
  limit 1
) ph on true
join public.project_steps s on s.id = ph.step_id
left join public.clay_bodies cb on cb.id = p.clay_body_id
where not exists (
  select 1 from public.project_steps e
  join public.firings ef on ef.id = e.firing_id
  where e.project_id = p.id and e.kind = 'firing' and ef.firing_type = 'glaze'
);
