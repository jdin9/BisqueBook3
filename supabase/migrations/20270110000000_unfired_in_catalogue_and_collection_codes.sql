-- 1. Pieces that haven't been glaze fired yet show in the catalogue too.
--    catalogue_items is every glaze firing result (as before) plus, for each
--    piece with a photo and no glaze firing yet, its main photo (the one the
--    potter picked, else the newest added). `stage` says where it's at: fired,
--    glazed, bisqued or greenware (not shown, just used for matching).
--    Filters about the firing (cone, outcome, colours...) only match fired ones.
-- 2. Any collection can have a share code and link, not only studios. Joining
--    an open collection with its code just joins it, like the Join button.

-- ---------------------------------------------------------------------------
-- 1. Unfired pieces in the catalogue
-- ---------------------------------------------------------------------------

create or replace view public.catalogue_items with (security_invoker = true) as
select r.*, 'fired'::text as stage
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

grant select on public.catalogue_items to anon, authenticated;

drop function if exists public.catalogue_count(jsonb);
drop function if exists public.catalogue(jsonb, int, int);

create function public.catalogue(p jsonb default '{}', p_limit int default 24, p_offset int default 0)
returns setof public.catalogue_items
language sql
stable
security invoker
set search_path = ''
as $$
  with f as (
    select
      public.jsonb_uuid_list(p, 'glazes') as glazes,
      coalesce(p ->> 'glaze_mode', 'all') as glaze_mode,
      coalesce((p ->> 'exact')::boolean, false) as exact,
      public.jsonb_text_list(p, 'colours') as colours,
      public.jsonb_text_list(p, 'finishes') as finishes,
      public.jsonb_uuid_list(p, 'brands') as brands,
      public.jsonb_text_list(p, 'glaze_kinds') as glaze_kinds,
      coalesce((p ->> 'recipes')::boolean, false) as recipes,
      public.jsonb_uuid_list(p, 'clays') as clays,
      public.jsonb_text_list(p, 'clay_colours') as clay_colours,
      public.jsonb_text_list(p, 'clay_kinds') as clay_kinds,
      public.jsonb_text_list(p, 'cones') as cones,
      public.jsonb_text_list(p, 'atmospheres') as atmospheres,
      public.jsonb_text_list(p, 'kilns') as kilns,
      public.jsonb_uuid_list(p, 'collections') as collections,
      coalesce((p ->> 'mine')::boolean, false) as mine,
      public.jsonb_text_list(p, 'outcomes') as outcomes,
      public.jsonb_text_list(p, 'hide') as hide,
      public.jsonb_text_list(p, 'methods') as methods,
      public.jsonb_text_list(p, 'techniques') as techniques,
      public.jsonb_uuid_list(p, 'potters') as potters,
      public.jsonb_text_list(p, 'stages') as stages
  ),
  shelf as (
    select
      (select coalesce(array_agg(distinct cg.glaze_id), '{}') from public.collection_glazes cg
        where cg.collection_id = any (f.collections) and not cg.retired) as chosen,
      (select coalesce(array_agg(distinct cg.glaze_id), '{}') from public.collection_members m
        join public.collection_glazes cg on cg.collection_id = m.collection_id and not cg.retired
        where m.user_id = (select auth.uid())) as joined
    from f
  )
  select r.* from public.catalogue_items r, f, shelf
  where r.photo_url is not null
    -- A fired piece needs its glazes logged; an unfired one may not be glazed yet,
    -- but only glazed ones match "glazes on these shelves".
    and (cardinality(r.glaze_ids) > 0
         or (r.stage <> 'fired' and cardinality(f.collections) = 0 and not f.mine))
    and (cardinality(f.stages) = 0 or r.stage = any (f.stages))
    and (cardinality(f.glazes) = 0 or case when f.glaze_mode = 'any' then r.glaze_ids && f.glazes else r.glaze_ids @> f.glazes end)
    and (not f.exact or r.glaze_ids <@ f.glazes)
    and (cardinality(f.colours) = 0 or r.result_colours && f.colours)
    and (cardinality(f.finishes) = 0 or r.result_finishes && f.finishes)
    and (cardinality(f.brands) = 0 or exists (
      select 1 from public.glazes g where g.id = any (r.glaze_ids) and g.brand_id = any (f.brands)))
    and (cardinality(f.glaze_kinds) = 0 or exists (
      select 1 from public.glazes g where g.id = any (r.glaze_ids) and g.kind::text = any (f.glaze_kinds)))
    and (not f.recipes or exists (
      select 1 from public.glazes g where g.id = any (r.glaze_ids) and g.recipe_owner is not null))
    and (cardinality(f.clays) = 0 or r.clay_body_id = any (f.clays))
    and (cardinality(f.clay_colours) = 0 or r.clay_colours && f.clay_colours)
    and (cardinality(f.clay_kinds) = 0 or exists (
      select 1 from public.clay_bodies c where c.id = r.clay_body_id and c.kind::text = any (f.clay_kinds)))
    and (cardinality(f.cones) = 0 or r.cone = any (f.cones))
    and (cardinality(f.atmospheres) = 0 or r.atmosphere::text = any (f.atmospheres))
    and (cardinality(f.kilns) = 0 or r.kiln_type::text = any (f.kilns))
    and (cardinality(f.collections) = 0 or r.glaze_ids <@ shelf.chosen)
    and (not f.mine or r.glaze_ids <@ shelf.joined)
    and (cardinality(f.outcomes) = 0 or r.outcome_tags && f.outcomes)
    and (cardinality(f.hide) = 0 or not (r.outcome_tags && f.hide))
    and (cardinality(f.methods) = 0 or r.layer_methods && f.methods)
    and (cardinality(f.techniques) = 0 or r.layer_techniques && f.techniques)
    and (cardinality(f.potters) = 0 or r.owner_id = any (f.potters))
  order by r.happened_on desc, r.created_at desc
  limit least(greatest(p_limit, 1), 1000) offset greatest(p_offset, 0);
$$;

grant execute on function public.catalogue(jsonb, int, int) to anon, authenticated;

create function public.catalogue_count(p jsonb default '{}')
returns int
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::int from public.catalogue(p, 1000, 0);
$$;
grant execute on function public.catalogue_count(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Share codes for every collection
-- ---------------------------------------------------------------------------

-- Owners and editors make a code for any collection.
drop policy if exists "Owners and managers make the invite" on public.studio_invites;
create policy "Owners and managers make the invite" on public.studio_invites
  for insert to authenticated
  with check ((select public.can_edit_collection(collection_id)));

-- An open collection's code isn't a secret: anyone who can see it can share it.
drop policy if exists "Anyone sees an open collection's code" on public.studio_invites;
create policy "Anyone sees an open collection's code" on public.studio_invites
  for select to anon, authenticated
  using (not (select public.is_studio(collection_id)));

drop function if exists public.studio_by_code(text);
create function public.studio_by_code(p_code text)
returns table (id uuid, name text, description text, owner_name text, members int, is_studio boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.description, coalesce(p.display_name, '@' || p.username),
         (select count(*)::int from public.collection_members m where m.collection_id = c.id),
         c.is_studio
  from public.studio_invites i
  join public.collections c on c.id = i.collection_id
  join public.profiles p on p.id = c.owner_id
  where i.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;
revoke all on function public.studio_by_code(text) from public;
grant execute on function public.studio_by_code(text) to anon, authenticated;

create or replace function public.join_studio(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  select i.collection_id into cid
  from public.studio_invites i
  where i.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if cid is null then return null; end if;
  insert into public.collection_members (collection_id, user_id) values (cid, (select auth.uid()))
  on conflict do nothing;
  return cid;
end;
$$;
