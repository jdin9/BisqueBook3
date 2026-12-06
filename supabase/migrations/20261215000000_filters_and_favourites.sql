-- 1. How a glaze firing came out, in the potter's words: the colours and
--    finish of the glaze, and the fired colour of the clay. The catalogue's
--    colour and finish filters use only these, never the catalog's guesses:
--    Blue Rutile layered with something else may not come out blue.
-- 2. The catalogue takes any mix of filters (one jsonb argument).
-- 3. Favourites: members save results into their own folders ("Try later").

-- ---------------------------------------------------------------------------
-- Result colours and finish
-- ---------------------------------------------------------------------------
alter table public.project_steps
  add column result_colours text[] not null default '{}'
    check (result_colours <@ array['clear','white','cream','grey','black','brown','tan','red','orange','yellow',
                                   'green','teal','blue','purple','pink','speckled']::text[]),
  add column result_finishes text[] not null default '{}'
    check (result_finishes <@ array['gloss','satin','matte','crystalline','textured','crawl','metallic','translucent']::text[]),
  add column clay_colours text[] not null default '{}'
    check (clay_colours <@ array['white','cream','grey','black','brown','tan','red','orange','yellow',
                                 'green','teal','blue','purple','pink','speckled']::text[]);

-- ---------------------------------------------------------------------------
-- Firing results: now with what the filters need
-- ---------------------------------------------------------------------------
drop function public.catalogue(uuid[], boolean, text, text, uuid, int, int);
drop view public.firing_results;

create view public.firing_results with (security_invoker = true) as
select
  s.id as step_id,
  s.project_id,
  s.firing_id,
  s.happened_on,
  s.created_at,
  s.outcome_tags,
  s.result_colours,
  s.result_finishes,
  s.clay_colours,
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
where s.kind = 'firing' and f.firing_type = 'glaze';

grant select on public.firing_results to anon, authenticated;

-- A jsonb array of strings as text[] ('{}' when missing).
create or replace function public.jsonb_text_list(p jsonb, k text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(x), '{}') from jsonb_array_elements_text(
    case when jsonb_typeof(p -> k) = 'array' then p -> k else '[]'::jsonb end) x;
$$;

-- A jsonb array of ids as uuid[] (anything that isn't an id is ignored).
create or replace function public.jsonb_uuid_list(p jsonb, k text)
returns uuid[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(x::uuid), '{}') from unnest(public.jsonb_text_list(p, k)) x
  where x ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
$$;

-- The catalogue: results with a photo, newest first. Every filter is optional;
-- a filter with several values matches any of them, except glazes in "all"
-- mode (the default), which matches pieces that used every one of them.
--   glazes, glaze_mode ('all' | 'any'), colours, finishes, brands, glaze_kinds,
--   recipes (true: a custom recipe is on it), clays, clay_colours, clay_kinds,
--   cones, atmospheres, kilns, collections (only glazes on these shelves),
--   mine (only glazes in the collections the member has joined), outcomes,
--   hide (outcomes to leave out), methods, techniques, potters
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

-- ---------------------------------------------------------------------------
-- Favourites: folders of saved results, private to their owner
-- ---------------------------------------------------------------------------
create table public.saved_folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index saved_folders_name_key on public.saved_folders (owner_id, lower(name));

create table public.saved_results (
  folder_id uuid not null references public.saved_folders (id) on delete cascade,
  step_id uuid not null references public.project_steps (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (folder_id, step_id)
);
create index saved_results_owner_idx on public.saved_results (owner_id, step_id);
create index saved_results_step_idx on public.saved_results (step_id);

alter table public.saved_folders enable row level security;
alter table public.saved_results enable row level security;

create policy "Members see their folders" on public.saved_folders for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Members make folders" on public.saved_folders for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Members rename their folders" on public.saved_folders for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Members delete their folders" on public.saved_folders for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Members see what they saved" on public.saved_results for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Members save into their folders" on public.saved_results for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.saved_folders sf where sf.id = folder_id and sf.owner_id = (select auth.uid()))
    and (select public.can_view_project(s.project_id) from public.project_steps s where s.id = step_id)
  );
create policy "Members unsave" on public.saved_results for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Limits: 50 folders and 5,000 saved results a member.
create or replace function public.saved_limits()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'saved_folders' then
    if (select count(*) from public.saved_folders where owner_id = new.owner_id) >= 50 then
      raise exception 'You can have up to 50 folders' using errcode = '54000';
    end if;
  elsif (select count(*) from public.saved_results where owner_id = new.owner_id) >= 5000 then
    raise exception 'You''ve saved the most you can (5,000). Remove some first' using errcode = '54000';
  end if;
  return new;
end;
$$;

create trigger saved_folders_limit before insert on public.saved_folders
  for each row execute function public.saved_limits();
create trigger saved_results_limit before insert on public.saved_results
  for each row execute function public.saved_limits();
