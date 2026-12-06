-- Glaze and clay pages, and ratings.
-- 1. The catalogue can show a glaze "on its own" (exact: no other glazes).
-- 2. glaze_partners: the glazes a glaze is most often layered with.
--    clay_glazes: the glazes most used on a clay body.
-- 3. Ratings: 1 to 5 stars and an optional note, one per member per glaze or
--    clay body, only from members who've logged a piece with it.

create or replace function public.catalogue(p jsonb default '{}', p_limit int default 24, p_offset int default 0)
returns setof public.firing_results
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
      public.jsonb_uuid_list(p, 'potters') as potters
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
  select r.* from public.firing_results r, f, shelf
  where r.photo_url is not null
    and cardinality(r.glaze_ids) > 0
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

-- How many results match (up to 1,000).
create or replace function public.catalogue_count(p jsonb default '{}')
returns int
language sql
stable
security invoker
set search_path = ''
as $$
  select count(*)::int from public.catalogue(p, 1000, 0);
$$;
grant execute on function public.catalogue_count(jsonb) to anon, authenticated;

-- The glazes most often on the same piece as this one (results with a photo).
create or replace function public.glaze_partners(p_glaze uuid, p_limit int default 12)
returns table (glaze_id uuid, pieces int)
language sql
stable
security invoker
set search_path = ''
as $$
  select g, count(distinct r.step_id)::int
  from public.firing_results r, unnest(r.glaze_ids) g
  where r.photo_url is not null and p_glaze = any (r.glaze_ids) and g <> p_glaze
  group by g
  order by 2 desc, g
  limit least(greatest(p_limit, 1), 50);
$$;
grant execute on function public.glaze_partners(uuid, int) to anon, authenticated;

-- The glazes most used on pieces made on this clay body.
create or replace function public.clay_glazes(p_clay uuid, p_limit int default 12)
returns table (glaze_id uuid, pieces int)
language sql
stable
security invoker
set search_path = ''
as $$
  select g, count(distinct r.step_id)::int
  from public.firing_results r, unnest(r.glaze_ids) g
  where r.photo_url is not null and r.clay_body_id = p_clay
  group by g
  order by 2 desc, g
  limit least(greatest(p_limit, 1), 50);
$$;
grant execute on function public.clay_glazes(uuid, int) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Ratings
-- ---------------------------------------------------------------------------
create table public.catalog_ratings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  glaze_id uuid references public.glazes (id) on delete cascade,
  clay_body_id uuid references public.clay_bodies (id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((glaze_id is null) <> (clay_body_id is null))
);
create unique index catalog_ratings_glaze_key on public.catalog_ratings (glaze_id, user_id) where glaze_id is not null;
create unique index catalog_ratings_clay_key on public.catalog_ratings (clay_body_id, user_id) where clay_body_id is not null;
create index catalog_ratings_user_idx on public.catalog_ratings (user_id);

-- Whether the signed-in member has logged a piece with this glaze or clay body.
create or replace function public.has_used_catalog_item(p_glaze uuid, p_clay uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_glaze is not null then exists (
      select 1 from public.project_steps s join public.projects p on p.id = s.project_id
      where p.owner_id = (select auth.uid()) and s.glaze_id = p_glaze)
    when p_clay is not null then exists (
      select 1 from public.projects p where p.owner_id = (select auth.uid()) and p.clay_body_id = p_clay)
    else false
  end;
$$;
grant execute on function public.has_used_catalog_item(uuid, uuid) to authenticated;

alter table public.catalog_ratings enable row level security;

create policy "Ratings are public" on public.catalog_ratings for select using (true);
create policy "Members rate what they've used" on public.catalog_ratings for insert to authenticated
  with check (user_id = (select auth.uid()) and public.has_used_catalog_item(glaze_id, clay_body_id));
create policy "Members change their ratings" on public.catalog_ratings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.has_used_catalog_item(glaze_id, clay_body_id));
create policy "Members remove their ratings" on public.catalog_ratings for delete to authenticated
  using (user_id = (select auth.uid()));

-- Merging a duplicate catalog item now also moves its ratings.
create or replace function public.merge_catalog_item(p_type text, p_from uuid, p_into uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Admins only' using errcode = '42501'; end if;
  if p_from = p_into then raise exception 'Choose a different item' using errcode = '22023'; end if;
  if p_type = 'glaze' then
    if not exists (select 1 from public.glazes where id = p_into) then
      raise exception 'Item not found' using errcode = '22023';
    end if;
    update public.project_steps set glaze_id = p_into where glaze_id = p_from;
    insert into public.collection_glazes (collection_id, glaze_id, retired, added_by, added_at)
      select collection_id, p_into, retired, added_by, added_at from public.collection_glazes where glaze_id = p_from
      on conflict do nothing;
    delete from public.collection_suggestions s where s.glaze_id = p_from and s.status = 'open'
      and exists (select 1 from public.collection_suggestions t where t.glaze_id = p_into and t.status = 'open'
                  and t.collection_id = s.collection_id and t.suggested_by = s.suggested_by);
    update public.collection_suggestions set glaze_id = p_into where glaze_id = p_from;
    delete from public.catalog_ratings r where r.glaze_id = p_from
      and exists (select 1 from public.catalog_ratings t where t.glaze_id = p_into and t.user_id = r.user_id);
    update public.catalog_ratings set glaze_id = p_into where glaze_id = p_from;
    delete from public.glazes where id = p_from;
  elsif p_type = 'clay' then
    if not exists (select 1 from public.clay_bodies where id = p_into) then
      raise exception 'Item not found' using errcode = '22023';
    end if;
    update public.projects set clay_body_id = p_into where clay_body_id = p_from;
    insert into public.collection_clays (collection_id, clay_body_id, retired, added_by, added_at)
      select collection_id, p_into, retired, added_by, added_at from public.collection_clays where clay_body_id = p_from
      on conflict do nothing;
    delete from public.collection_suggestions s where s.clay_body_id = p_from and s.status = 'open'
      and exists (select 1 from public.collection_suggestions t where t.clay_body_id = p_into and t.status = 'open'
                  and t.collection_id = s.collection_id and t.suggested_by = s.suggested_by);
    update public.collection_suggestions set clay_body_id = p_into where clay_body_id = p_from;
    delete from public.catalog_ratings r where r.clay_body_id = p_from
      and exists (select 1 from public.catalog_ratings t where t.clay_body_id = p_into and t.user_id = r.user_id);
    update public.catalog_ratings set clay_body_id = p_into where clay_body_id = p_from;
    delete from public.clay_bodies where id = p_from;
  else
    raise exception 'Unknown catalog' using errcode = '22023';
  end if;
end;
$$;
