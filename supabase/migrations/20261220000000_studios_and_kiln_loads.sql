-- Studios and kiln loads.
--
-- A collection can be marked as a studio. A studio:
--   * is joined only with its invite link or code (no one-tap join);
--   * is run by its owner and managers (the collection's editors). Managers
--     remove members; only the owner changes who the managers are;
--   * can be members-only: then its page, shelf, firings and member list are
--     hidden from everyone who isn't in it. Projects stay public as always;
--   * loads kilns. A manager starts a kiln load from one of the studio's
--     firings, adds pieces from members' projects, and fires it. Firing adds
--     a firing step to every piece in the load, owned by the piece's potter,
--     who then adds photos and how it came out.

-- ---------------------------------------------------------------------------
-- Studios
-- ---------------------------------------------------------------------------

alter table public.collections
  add column is_studio boolean not null default false,
  add column members_only boolean not null default false,
  add constraint collections_members_only_studio check (not members_only or is_studio);

-- Invite codes live in their own table so only the owner and managers can read them.
create table public.studio_invites (
  collection_id uuid primary key references public.collections (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create or replace function public.is_studio(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select c.is_studio from public.collections c where c.id = cid), false);
$$;

create or replace function public.is_collection_member(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.collection_members m where m.collection_id = cid and m.user_id = (select auth.uid())
  );
$$;

-- Everyone sees a collection unless it's a members-only studio; then only its
-- owner, managers and members do.
create or replace function public.can_see_collection(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.collections c
    where c.id = cid
      and (
        not c.members_only
        or c.owner_id = (select auth.uid())
        or exists (select 1 from public.collection_members m where m.collection_id = c.id and m.user_id = (select auth.uid()))
        or exists (select 1 from public.collection_editors e where e.collection_id = c.id and e.user_id = (select auth.uid()))
      )
  );
$$;

-- Who may take someone out of a collection: themselves (leaving), the owner
-- (anyone but themselves), or a manager (plain members only).
create or replace function public.can_remove_member(cid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select uid = (select auth.uid()) and not exists (
           select 1 from public.collections c where c.id = cid and c.owner_id = uid)
    or exists (
      select 1 from public.collections c
      where c.id = cid and c.owner_id <> uid
        and (
          c.owner_id = (select auth.uid())
          or (
            exists (select 1 from public.collection_editors e where e.collection_id = cid and e.user_id = (select auth.uid()))
            and not exists (select 1 from public.collection_editors e where e.collection_id = cid and e.user_id = uid)
          )
        )
    );
$$;

revoke all on function public.is_studio(uuid) from public;
revoke all on function public.is_collection_member(uuid) from public;
revoke all on function public.can_see_collection(uuid) from public;
revoke all on function public.can_remove_member(uuid, uuid) from public;
grant execute on function public.is_studio(uuid) to anon, authenticated;
grant execute on function public.is_collection_member(uuid) to anon, authenticated;
grant execute on function public.can_see_collection(uuid) to anon, authenticated;
grant execute on function public.can_remove_member(uuid, uuid) to authenticated;

-- Reading: members-only studios are hidden from outsiders.
drop policy "Collections are public" on public.collections;
create policy "Collections are public unless members-only" on public.collections for select
  using ((select public.can_see_collection(id)));

drop policy "Editors are public" on public.collection_editors;
create policy "Managers are visible with their collection" on public.collection_editors for select
  using ((select public.can_see_collection(collection_id)));

drop policy "Memberships are public" on public.collection_members;
create policy "Members are visible with their collection" on public.collection_members for select
  using (user_id = (select auth.uid()) or (select public.can_see_collection(collection_id)));

drop policy "Collection glazes are public" on public.collection_glazes;
create policy "Collection glazes are visible with their collection" on public.collection_glazes for select
  using ((select public.can_see_collection(collection_id)));

drop policy "Collection clays are public" on public.collection_clays;
create policy "Collection clays are visible with their collection" on public.collection_clays for select
  using ((select public.can_see_collection(collection_id)));

drop policy "Studio firings are public" on public.collection_firings;
create policy "Studio firings are visible with their collection" on public.collection_firings for select
  using ((select public.can_see_collection(collection_id)));

-- Joining: one tap for ordinary collections; studios only through join_studio().
drop policy "Anyone joins for themselves" on public.collection_members;
create policy "Anyone joins an open collection for themselves" on public.collection_members for insert to authenticated
  with check (user_id = (select auth.uid()) and not (select public.is_studio(collection_id)));

-- Leaving, and managers removing members.
drop policy "Anyone leaves for themselves" on public.collection_members;
create policy "Members leave; owners and managers remove" on public.collection_members for delete to authenticated
  using ((select public.can_remove_member(collection_id, user_id)));

alter table public.studio_invites enable row level security;
create policy "Owners and managers see the invite" on public.studio_invites for select to authenticated
  using ((select public.can_edit_collection(collection_id)));
create policy "Owners and managers make the invite" on public.studio_invites for insert to authenticated
  with check ((select public.can_edit_collection(collection_id)) and (select public.is_studio(collection_id)));
create policy "Owners and managers change the invite" on public.studio_invites for update to authenticated
  using ((select public.can_edit_collection(collection_id)))
  with check ((select public.can_edit_collection(collection_id)));

-- What someone holding an invite code sees before joining.
create or replace function public.studio_by_code(p_code text)
returns table (id uuid, name text, description text, owner_name text, members int)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.description, coalesce(p.display_name, '@' || p.username),
         (select count(*)::int from public.collection_members m where m.collection_id = c.id)
  from public.studio_invites i
  join public.collections c on c.id = i.collection_id and c.is_studio
  join public.profiles p on p.id = c.owner_id
  where i.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
$$;

-- Join a studio with its code. Returns the studio's id, or null for a wrong code.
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
  from public.studio_invites i join public.collections c on c.id = i.collection_id and c.is_studio
  where i.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if cid is null then return null; end if;
  insert into public.collection_members (collection_id, user_id) values (cid, (select auth.uid()))
  on conflict do nothing;
  return cid;
end;
$$;

revoke all on function public.studio_by_code(text) from public;
revoke all on function public.join_studio(text) from public;
grant execute on function public.studio_by_code(text) to anon, authenticated;
grant execute on function public.join_studio(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Kiln loads
-- ---------------------------------------------------------------------------

create type public.kiln_load_status as enum ('loading', 'fired');

create table public.kiln_loads (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  preset_id uuid references public.collection_firings (id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  firing_type public.firing_type not null,
  cone text check (cone is null or char_length(cone) <= 4),
  temperature integer check (temperature is null or temperature between 100 and 3000),
  temperature_unit public.temperature_unit,
  atmosphere public.atmosphere,
  kiln_type public.kiln_type,
  schedule_notes text check (schedule_notes is null or char_length(schedule_notes) <= 1000),
  status public.kiln_load_status not null default 'loading',
  fired_on date,
  fired_by uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cone is not null or temperature is not null),
  check (temperature is null or temperature_unit is not null),
  check ((status = 'fired') = (fired_on is not null))
);

create index kiln_loads_collection_idx on public.kiln_loads (collection_id, status, created_at desc);

create trigger kiln_loads_updated_at
  before update on public.kiln_loads
  for each row execute function public.set_updated_at();

create table public.kiln_load_items (
  load_id uuid not null references public.kiln_loads (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (load_id, project_id)
);

create index kiln_load_items_project_idx on public.kiln_load_items (project_id);

-- A firing made by a kiln load remembers it.
alter table public.firings add column kiln_load_id uuid references public.kiln_loads (id) on delete set null;
create index firings_kiln_load_idx on public.firings (kiln_load_id) where kiln_load_id is not null;

create or replace function public.kiln_load_collection(lid uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select collection_id from public.kiln_loads where id = lid;
$$;

create or replace function public.kiln_load_is_loading(lid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.kiln_loads where id = lid and status = 'loading');
$$;

-- A project may go in a studio's kiln when its potter is in the studio.
create or replace function public.project_in_studio(pid uuid, cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    join public.collection_members m on m.user_id = p.owner_id and m.collection_id = cid
    where p.id = pid
  );
$$;

revoke all on function public.kiln_load_collection(uuid) from public;
revoke all on function public.kiln_load_is_loading(uuid) from public;
revoke all on function public.project_in_studio(uuid, uuid) from public;
grant execute on function public.kiln_load_collection(uuid) to authenticated;
grant execute on function public.kiln_load_is_loading(uuid) to authenticated;
grant execute on function public.project_in_studio(uuid, uuid) to authenticated;

alter table public.kiln_loads enable row level security;
alter table public.kiln_load_items enable row level security;

create policy "Studio members see the kiln loads" on public.kiln_loads for select to authenticated
  using ((select public.can_edit_collection(collection_id)) or (select public.is_collection_member(collection_id)));
create policy "Managers start kiln loads" on public.kiln_loads for insert to authenticated
  with check (
    (select public.can_edit_collection(collection_id)) and (select public.is_studio(collection_id))
    and status = 'loading' and created_by = (select auth.uid())
  );
create policy "Managers change loads still being loaded" on public.kiln_loads for update to authenticated
  using ((select public.can_edit_collection(collection_id)) and status = 'loading')
  with check ((select public.can_edit_collection(collection_id)) and status = 'loading');
create policy "Managers delete loads still being loaded" on public.kiln_loads for delete to authenticated
  using ((select public.can_edit_collection(collection_id)) and status = 'loading');

create policy "Managers see what's in the load; potters see their own pieces" on public.kiln_load_items for select to authenticated
  using (
    (select public.can_edit_collection(public.kiln_load_collection(load_id)))
    or (select public.owns_project(project_id))
  );
create policy "Managers add members' pieces" on public.kiln_load_items for insert to authenticated
  with check (
    added_by = (select auth.uid())
    and (select public.kiln_load_is_loading(load_id))
    and (select public.can_edit_collection(public.kiln_load_collection(load_id)))
    and (select public.project_in_studio(project_id, public.kiln_load_collection(load_id)))
  );
create policy "Managers and the piece's potter take pieces out" on public.kiln_load_items for delete to authenticated
  using (
    (select public.kiln_load_is_loading(load_id))
    and (
      (select public.can_edit_collection(public.kiln_load_collection(load_id)))
      or (select public.owns_project(project_id))
    )
  );

-- Potters see the kiln load their own pieces are in (its name and firing).
create policy "Potters see loads their pieces are in" on public.kiln_loads for select to authenticated
  using (exists (
    select 1 from public.kiln_load_items i
    join public.projects p on p.id = i.project_id
    where i.load_id = kiln_loads.id and p.owner_id = (select auth.uid())
  ));

-- Fire a load: every piece in it gets a firing step on its own timeline, with
-- a firing record owned by its potter (so they can edit it like any other).
-- Pieces whose potter has left the studio are taken out first. Returns how
-- many pieces were fired.
create or replace function public.fire_kiln_load(p_load uuid, p_fired_on date)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.kiln_loads;
  it record;
  fid uuid;
  n int := 0;
begin
  select * into l from public.kiln_loads where id = p_load for update;
  if l.id is null or not public.can_edit_collection(l.collection_id) then
    raise exception 'Only the studio''s owner and managers can fire its kiln loads' using errcode = '42501';
  end if;
  if l.status <> 'loading' then
    raise exception 'This load has already been fired' using errcode = '22023';
  end if;
  if p_fired_on is null or p_fired_on > current_date + 1 or p_fired_on < date '2000-01-01' then
    raise exception 'Choose the day it was fired' using errcode = '22023';
  end if;

  delete from public.kiln_load_items i
  where i.load_id = l.id and not public.project_in_studio(i.project_id, l.collection_id);

  for it in
    select i.project_id, p.owner_id
    from public.kiln_load_items i join public.projects p on p.id = i.project_id
    where i.load_id = l.id
  loop
    insert into public.firings (created_by, firing_type, cone, temperature, temperature_unit, atmosphere,
                                kiln_type, schedule_notes, kiln_load_id)
    values (it.owner_id, l.firing_type, l.cone, l.temperature, l.temperature_unit, l.atmosphere,
            l.kiln_type, l.schedule_notes, l.id)
    returning id into fid;
    insert into public.project_steps (project_id, kind, happened_on, firing_id)
    values (it.project_id, 'firing', p_fired_on, fid);
    n := n + 1;
  end loop;

  if n = 0 then
    raise exception 'Add some pieces to the load first' using errcode = '22023';
  end if;

  update public.kiln_loads
  set status = 'fired', fired_on = p_fired_on, fired_by = (select auth.uid())
  where id = l.id;
  return n;
end;
$$;

revoke all on function public.fire_kiln_load(uuid, date) from public;
grant execute on function public.fire_kiln_load(uuid, date) to authenticated;

-- Keep lists sane.
create or replace function public.kiln_load_items_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.kiln_load_items where load_id = new.load_id) >= 500 then
    raise exception 'A kiln load holds up to 500 pieces' using errcode = '54000';
  end if;
  return new;
end;
$$;

create trigger kiln_load_items_limit before insert on public.kiln_load_items
  for each row execute function public.kiln_load_items_limit();
