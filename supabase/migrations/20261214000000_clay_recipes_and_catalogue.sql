-- 1. Clay recipes: clay bodies a member mixes themselves (e.g. with stains),
--    like glaze recipes: "Custom recipe" brand, line "by @username".
-- 2. The catalogue: every glaze firing with a photo, filterable by glazes
--    (one or a combination), cone, atmosphere, clay body, and "only glazes I
--    have" (from the collections the member has joined).

-- ---------------------------------------------------------------------------
-- Clay recipes
-- ---------------------------------------------------------------------------
alter table public.clay_bodies
  add column recipe_owner uuid references public.profiles (id) on delete set null,
  add column recipe text check (recipe is null or char_length(recipe) <= 4000);
create index clay_bodies_recipe_owner_idx on public.clay_bodies (recipe_owner) where recipe_owner is not null;

create policy "Makers delete their clay recipes" on public.clay_bodies for delete to authenticated
  using (recipe_owner = (select auth.uid()));

drop function public.save_recipe(uuid, text, text, text[], text);

-- Create (p_id null) or update a custom glaze or clay recipe. Only its maker
-- (or an admin) can update it. Returns the recipe's id.
create or replace function public.save_recipe(
  p_type text, p_id uuid, p_name text, p_kind text, p_cones text[], p_recipe text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_username text;
  v_brand uuid;
  v_name text := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
  v_recipe text := nullif(btrim(coalesce(p_recipe, '')), '');
  v_cones text[] := coalesce((select array_agg(distinct c) from unnest(coalesce(p_cones, '{}')) c
                              where c in ('022','019','018','06','05','04','03','02','01','1','2','3','4','5','6','7','8','9','10','11','12','13')), '{}');
  v_id uuid;
begin
  select username into v_username from public.profiles where id = uid and onboarded;
  if uid is null or v_username is null then
    raise exception 'Sign in to save a recipe' using errcode = '42501';
  end if;
  if p_type not in ('glaze', 'clay') then raise exception 'Unknown catalog' using errcode = '22023'; end if;
  if v_name is null or char_length(v_name) > 120 then
    raise exception 'Give the recipe a name (up to 120 characters)' using errcode = '22023';
  end if;
  if char_length(v_recipe) > 4000 then raise exception 'The recipe is too long' using errcode = '22023'; end if;
  select id into v_brand from public.brands where lower(name) = 'custom recipe';

  if p_type = 'glaze' then
    if exists (select 1 from public.glazes where recipe_owner = uid and lower(name) = lower(v_name) and id is distinct from p_id) then
      raise exception 'You already have a glaze recipe called "%"', v_name using errcode = '23505';
    end if;
    if p_id is null then
      if (select count(*) from public.glazes where recipe_owner = uid) >= 200 then
        raise exception 'You''ve reached the limit of 200 recipes' using errcode = '54000';
      end if;
      insert into public.glazes (brand_id, line, name, kind, cones, status, recipe_owner, recipe, created_by)
      values (v_brand, 'by @' || v_username, v_name,
              case when p_kind = 'underglaze' then 'underglaze'::public.glaze_kind else 'glaze'::public.glaze_kind end,
              v_cones, 'approved', uid, v_recipe, uid)
      returning id into v_id;
    else
      update public.glazes set name = v_name, cones = v_cones, recipe = v_recipe,
        kind = case when p_kind = 'underglaze' then 'underglaze'::public.glaze_kind else 'glaze'::public.glaze_kind end
      where id = p_id and recipe_owner is not null and (recipe_owner = uid or public.is_admin())
      returning id into v_id;
    end if;
  else
    if exists (select 1 from public.clay_bodies where recipe_owner = uid and lower(name) = lower(v_name) and id is distinct from p_id) then
      raise exception 'You already have a clay recipe called "%"', v_name using errcode = '23505';
    end if;
    if p_id is null then
      if (select count(*) from public.clay_bodies where recipe_owner = uid) >= 200 then
        raise exception 'You''ve reached the limit of 200 recipes' using errcode = '54000';
      end if;
      insert into public.clay_bodies (brand_id, line, name, kind, cones, status, recipe_owner, recipe, created_by)
      values (v_brand, 'by @' || v_username, v_name,
              case when p_kind in ('stoneware', 'porcelain', 'earthenware', 'raku', 'other')
                   then p_kind::public.clay_kind else 'stoneware'::public.clay_kind end,
              v_cones, 'approved', uid, v_recipe, uid)
      returning id into v_id;
    else
      update public.clay_bodies set name = v_name, cones = v_cones, recipe = v_recipe,
        kind = case when p_kind in ('stoneware', 'porcelain', 'earthenware', 'raku', 'other')
                    then p_kind::public.clay_kind else 'stoneware'::public.clay_kind end
      where id = p_id and recipe_owner is not null and (recipe_owner = uid or public.is_admin())
      returning id into v_id;
    end if;
  end if;
  if v_id is null then raise exception 'Recipe not found' using errcode = '42501'; end if;
  return v_id;
end;
$$;

revoke all on function public.save_recipe(text, uuid, text, text, text[], text) from public;
grant execute on function public.save_recipe(text, uuid, text, text, text[], text) to authenticated;

-- ---------------------------------------------------------------------------
-- Firing results, with what the catalogue filters and shows
-- ---------------------------------------------------------------------------
drop view public.firing_results;

create view public.firing_results with (security_invoker = true) as
select
  s.id as step_id,
  s.project_id,
  s.firing_id,
  s.happened_on,
  s.created_at,
  s.outcome_tags,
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
  (select ph.url from public.step_photos ph where ph.step_id = s.id order by ph.position, ph.created_at limit 1) as photo_url
from public.project_steps s
join public.firings f on f.id = s.firing_id
join public.projects p on p.id = s.project_id
where s.kind = 'firing' and f.firing_type = 'glaze';

grant select on public.firing_results to anon, authenticated;

-- The catalogue: results with a photo, newest first.
-- p_glazes: results that used all of these (in any order, with or without others).
-- p_mine: only results whose every glaze is in a collection the member has joined.
create or replace function public.catalogue(
  p_glazes uuid[] default '{}',
  p_mine boolean default false,
  p_cone text default null,
  p_atmosphere text default null,
  p_clay uuid default null,
  p_limit int default 24,
  p_offset int default 0
)
returns setof public.firing_results
language sql
stable
security invoker
set search_path = ''
as $$
  with mine as (
    select coalesce(array_agg(distinct cg.glaze_id), '{}') as ids
    from public.collection_members m
    join public.collection_glazes cg on cg.collection_id = m.collection_id and not cg.retired
    where m.user_id = (select auth.uid())
  )
  select r.* from public.firing_results r, mine
  where r.photo_url is not null
    and cardinality(r.glaze_ids) > 0
    and r.glaze_ids @> coalesce(p_glazes, '{}')
    and (not p_mine or r.glaze_ids <@ mine.ids)
    and (p_cone is null or r.cone = p_cone)
    and (p_atmosphere is null or r.atmosphere::text = p_atmosphere)
    and (p_clay is null or r.clay_body_id = p_clay)
  order by r.happened_on desc, r.created_at desc
  limit least(greatest(p_limit, 1), 1000) offset greatest(p_offset, 0);
$$;

grant execute on function public.catalogue(uuid[], boolean, text, text, uuid, int, int) to anon, authenticated;
