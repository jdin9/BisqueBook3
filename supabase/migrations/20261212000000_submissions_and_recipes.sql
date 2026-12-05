-- "I can't find it" and custom recipes.
--
-- Members can add a glaze or clay body that isn't in the catalog. It's usable
-- straight away by everyone, marked Unverified (status 'pending') until an
-- admin approves it, fixes it, or merges it into the existing item.
--
-- Custom recipes are glazes a member mixes themselves. They live in the glaze
-- catalog under the "Custom recipe" brand (line "by @username"), so they work
-- everywhere a glaze does. The maker can edit them; admins can too.

-- Unverified items are visible to everyone (rejected ones only to admins).
drop policy "Approved glazes are public" on public.glazes;
create policy "Approved and unverified glazes are public" on public.glazes for select
  using (status <> 'rejected' or (select public.is_admin()));
drop policy "Approved clay bodies are public" on public.clay_bodies;
create policy "Approved and unverified clay bodies are public" on public.clay_bodies for select
  using (status <> 'rejected' or (select public.is_admin()));

create index glazes_pending_idx on public.glazes (created_at) where status = 'pending';
create index clay_bodies_pending_idx on public.clay_bodies (created_at) where status = 'pending';

-- Recipes
alter table public.glazes
  add column recipe_owner uuid references public.profiles (id) on delete set null,
  add column recipe text check (recipe is null or char_length(recipe) <= 4000);
create index glazes_recipe_owner_idx on public.glazes (recipe_owner) where recipe_owner is not null;

insert into public.brands (name) values ('Custom recipe')
on conflict ((lower(name))) do nothing;

-- Recipe makers delete their own recipes (refused while a project uses one).
create policy "Makers delete their recipes" on public.glazes for delete to authenticated
  using (recipe_owner = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Add a missing glaze or clay body. Returns the item's id, and whether it was
-- already in the catalog (then nothing new is added).
-- ---------------------------------------------------------------------------
create or replace function public.submit_catalog_item(
  p_type text, p_brand text, p_line text, p_code text, p_name text, p_kind text, p_cones text[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_brand_name text := nullif(btrim(regexp_replace(coalesce(p_brand, ''), '\s+', ' ', 'g')), '');
  v_line text := nullif(btrim(coalesce(p_line, '')), '');
  v_code text := nullif(btrim(coalesce(p_code, '')), '');
  v_name text := nullif(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), '');
  v_cones text[] := coalesce((select array_agg(distinct c) from unnest(coalesce(p_cones, '{}')) c
                              where c in ('022','019','018','06','05','04','03','02','01','1','2','3','4','5','6','7','8','9','10','11','12','13')), '{}');
  v_brand uuid;
  v_id uuid;
  v_recent int;
begin
  if uid is null or not exists (select 1 from public.profiles where id = uid and onboarded) then
    raise exception 'Sign in to add to the catalog' using errcode = '42501';
  end if;
  if p_type not in ('glaze', 'clay') then raise exception 'Unknown catalog' using errcode = '22023'; end if;
  if v_brand_name is null or char_length(v_brand_name) > 80 then
    raise exception 'Enter the brand (up to 80 characters)' using errcode = '22023';
  end if;
  if lower(v_brand_name) = 'custom recipe' then
    raise exception 'Use "My own recipe" for glazes you mix yourself' using errcode = '22023';
  end if;
  if v_name is null or char_length(v_name) > 120 then
    raise exception 'Enter the name (up to 120 characters)' using errcode = '22023';
  end if;
  if char_length(v_line) > 80 or char_length(v_code) > 40 then
    raise exception 'The line or code is too long' using errcode = '22023';
  end if;

  select count(*) into v_recent from (
    select 1 from public.glazes where created_by = uid and status = 'pending' and created_at > now() - interval '1 day'
    union all
    select 1 from public.clay_bodies where created_by = uid and status = 'pending' and created_at > now() - interval '1 day'
  ) r;
  if v_recent >= 20 then
    raise exception 'You''ve added a lot today. Please try again tomorrow' using errcode = '54000';
  end if;

  select id into v_brand from public.brands where lower(name) = lower(v_brand_name);
  if v_brand is null then
    insert into public.brands (name) values (v_brand_name)
    on conflict ((lower(name))) do nothing
    returning id into v_brand;
    if v_brand is null then select id into v_brand from public.brands where lower(name) = lower(v_brand_name); end if;
  end if;

  if p_type = 'glaze' then
    select id into v_id from public.glazes
    where brand_id = v_brand and lower(coalesce(line, '')) = lower(coalesce(v_line, ''))
      and lower(name) = lower(v_name) and lower(coalesce(code, '')) = lower(coalesce(v_code, ''));
    if v_id is not null then return jsonb_build_object('id', v_id, 'existed', true); end if;
    -- Same brand and code already there (e.g. a slightly different name): use it.
    if v_code is not null then
      select id into v_id from public.glazes
      where brand_id = v_brand and status <> 'rejected'
        and regexp_replace(lower(code), '[^a-z0-9]', '', 'g') = regexp_replace(lower(v_code), '[^a-z0-9]', '', 'g')
      limit 1;
      if v_id is not null then return jsonb_build_object('id', v_id, 'existed', true); end if;
    end if;
    insert into public.glazes (brand_id, line, code, name, kind, cones, status, created_by)
    values (v_brand, v_line, v_code, v_name,
            case when p_kind = 'underglaze' then 'underglaze'::public.glaze_kind else 'glaze'::public.glaze_kind end,
            v_cones, 'pending', uid)
    returning id into v_id;
  else
    select id into v_id from public.clay_bodies
    where brand_id = v_brand and lower(coalesce(line, '')) = lower(coalesce(v_line, ''))
      and lower(name) = lower(v_name) and lower(coalesce(code, '')) = lower(coalesce(v_code, ''));
    if v_id is not null then return jsonb_build_object('id', v_id, 'existed', true); end if;
    if v_code is not null then
      select id into v_id from public.clay_bodies
      where brand_id = v_brand and status <> 'rejected'
        and regexp_replace(lower(code), '[^a-z0-9]', '', 'g') = regexp_replace(lower(v_code), '[^a-z0-9]', '', 'g')
      limit 1;
      if v_id is not null then return jsonb_build_object('id', v_id, 'existed', true); end if;
    end if;
    insert into public.clay_bodies (brand_id, line, code, name, kind, cones, status, created_by)
    values (v_brand, v_line, v_code, v_name,
            case when p_kind in ('stoneware', 'porcelain', 'earthenware', 'raku', 'other')
                 then p_kind::public.clay_kind else 'stoneware'::public.clay_kind end,
            v_cones, 'pending', uid)
    returning id into v_id;
  end if;
  return jsonb_build_object('id', v_id, 'existed', false);
end;
$$;

-- ---------------------------------------------------------------------------
-- Create (p_id null) or update a custom recipe. Only its maker (or an admin)
-- can update it. Returns the recipe's glaze id.
-- ---------------------------------------------------------------------------
create or replace function public.save_recipe(p_id uuid, p_name text, p_kind text, p_cones text[], p_recipe text)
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
  v_kind public.glaze_kind := case when p_kind = 'underglaze' then 'underglaze'::public.glaze_kind else 'glaze'::public.glaze_kind end;
  v_cones text[] := coalesce((select array_agg(distinct c) from unnest(coalesce(p_cones, '{}')) c
                              where c in ('022','019','018','06','05','04','03','02','01','1','2','3','4','5','6','7','8','9','10','11','12','13')), '{}');
  v_id uuid;
begin
  select username into v_username from public.profiles where id = uid and onboarded;
  if uid is null or v_username is null then
    raise exception 'Sign in to save a recipe' using errcode = '42501';
  end if;
  if v_name is null or char_length(v_name) > 120 then
    raise exception 'Give the recipe a name (up to 120 characters)' using errcode = '22023';
  end if;
  if char_length(v_recipe) > 4000 then raise exception 'The recipe is too long' using errcode = '22023'; end if;
  select id into v_brand from public.brands where lower(name) = 'custom recipe';

  if p_id is null then
    if (select count(*) from public.glazes where recipe_owner = uid) >= 200 then
      raise exception 'You''ve reached the limit of 200 recipes' using errcode = '54000';
    end if;
    if exists (select 1 from public.glazes where recipe_owner = uid and lower(name) = lower(v_name)) then
      raise exception 'You already have a recipe called "%"', v_name using errcode = '23505';
    end if;
    insert into public.glazes (brand_id, line, name, kind, cones, status, recipe_owner, recipe, created_by)
    values (v_brand, 'by @' || v_username, v_name, v_kind, v_cones, 'approved', uid, v_recipe, uid)
    returning id into v_id;
  else
    if exists (select 1 from public.glazes where recipe_owner = uid and lower(name) = lower(v_name) and id <> p_id) then
      raise exception 'You already have a recipe called "%"', v_name using errcode = '23505';
    end if;
    update public.glazes set name = v_name, kind = v_kind, cones = v_cones, recipe = v_recipe
    where id = p_id and recipe_owner is not null and (recipe_owner = uid or public.is_admin())
    returning id into v_id;
    if v_id is null then raise exception 'Recipe not found' using errcode = '42501'; end if;
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: merge a duplicate into the item it duplicates. Projects and
-- collections move over, then the duplicate is deleted.
-- ---------------------------------------------------------------------------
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
    delete from public.glazes where id = p_from;
  elsif p_type = 'clay' then
    if not exists (select 1 from public.clay_bodies where id = p_into) then
      raise exception 'Item not found' using errcode = '22023';
    end if;
    update public.projects set clay_body_id = p_into where clay_body_id = p_from;
    insert into public.collection_clays (collection_id, clay_body_id, retired, added_by, added_at)
      select collection_id, p_into, retired, added_by, added_at from public.collection_clays where clay_body_id = p_from
      on conflict do nothing;
    delete from public.clay_bodies where id = p_from;
  else
    raise exception 'Unknown catalog' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.submit_catalog_item(text, text, text, text, text, text, text[]) from public;
revoke all on function public.save_recipe(uuid, text, text, text[], text) from public;
revoke all on function public.merge_catalog_item(text, uuid, uuid) from public;
grant execute on function public.submit_catalog_item(text, text, text, text, text, text, text[]) to authenticated;
grant execute on function public.save_recipe(uuid, text, text, text[], text) to authenticated;
grant execute on function public.merge_catalog_item(text, uuid, uuid) to authenticated;
