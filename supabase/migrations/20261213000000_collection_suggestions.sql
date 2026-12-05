-- Suggestions: a member asks a collection's owner and editors to put a glaze
-- or clay body on the shelf. Editors add it or dismiss it; the member sees
-- which.

create table public.collection_suggestions (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  suggested_by uuid not null references public.profiles (id) on delete cascade,
  glaze_id uuid references public.glazes (id) on delete cascade,
  clay_body_id uuid references public.clay_bodies (id) on delete cascade,
  note text check (note is null or char_length(note) <= 300),
  status text not null default 'open' check (status in ('open', 'added', 'dismissed')),
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  check ((glaze_id is null) <> (clay_body_id is null))
);

-- One open suggestion per member per item.
create unique index collection_suggestions_open_glaze_key on public.collection_suggestions
  (collection_id, glaze_id, suggested_by) where status = 'open' and glaze_id is not null;
create unique index collection_suggestions_open_clay_key on public.collection_suggestions
  (collection_id, clay_body_id, suggested_by) where status = 'open' and clay_body_id is not null;
create index collection_suggestions_collection_idx on public.collection_suggestions (collection_id, status, created_at);
create index collection_suggestions_user_idx on public.collection_suggestions (suggested_by, created_at);

alter table public.collection_suggestions enable row level security;

create policy "Members see their suggestions; editors see the collection's"
  on public.collection_suggestions for select to authenticated
  using (suggested_by = (select auth.uid()) or (select public.can_edit_collection(collection_id)));

create policy "Members suggest to collections they've joined"
  on public.collection_suggestions for insert to authenticated
  with check (
    suggested_by = (select auth.uid())
    and status = 'open'
    and exists (
      select 1 from public.collection_members m
      where m.collection_id = collection_suggestions.collection_id and m.user_id = (select auth.uid())
    )
  );

create policy "Editors resolve suggestions"
  on public.collection_suggestions for update to authenticated
  using ((select public.can_edit_collection(collection_id)))
  with check ((select public.can_edit_collection(collection_id)));

create policy "Members withdraw their open suggestions; editors remove any"
  on public.collection_suggestions for delete to authenticated
  using (
    (suggested_by = (select auth.uid()) and status = 'open')
    or (select public.can_edit_collection(collection_id))
  );

-- Merging a duplicate catalog item now also moves suggestions over.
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
    delete from public.clay_bodies where id = p_from;
  else
    raise exception 'Unknown catalog' using errcode = '22023';
  end if;
end;
$$;
