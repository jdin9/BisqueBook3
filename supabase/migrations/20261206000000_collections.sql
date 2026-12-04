-- Milestone 2b: glaze collections.
-- A collection is a named, public set of glazes and clay bodies (a studio's
-- shelf, a personal kit). Anyone signed in can create unlimited collections
-- and join any collection in one tap. The owner and the editors they invite
-- change what's in it; only the owner renames, deletes or manages editors.

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text check (description is null or char_length(description) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index collections_owner_idx on public.collections (owner_id);

create trigger collections_updated_at
  before update on public.collections
  for each row execute function public.set_updated_at();

create table public.collection_editors (
  collection_id uuid not null references public.collections (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (collection_id, user_id)
);

create table public.collection_members (
  collection_id uuid not null references public.collections (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (collection_id, user_id)
);

create index collection_members_user_idx on public.collection_members (user_id);

create table public.collection_glazes (
  collection_id uuid not null references public.collections (id) on delete cascade,
  glaze_id uuid not null references public.glazes (id) on delete cascade,
  retired boolean not null default false,
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (collection_id, glaze_id)
);

create index collection_glazes_glaze_idx on public.collection_glazes (glaze_id);

create table public.collection_clays (
  collection_id uuid not null references public.collections (id) on delete cascade,
  clay_body_id uuid not null references public.clay_bodies (id) on delete cascade,
  retired boolean not null default false,
  added_by uuid references public.profiles (id) on delete set null,
  added_at timestamptz not null default now(),
  primary key (collection_id, clay_body_id)
);

create index collection_clays_clay_idx on public.collection_clays (clay_body_id);

-- The owner is always a member of their own collection.
create or replace function public.collection_add_owner_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.collection_members (collection_id, user_id)
  values (new.id, new.owner_id)
  on conflict do nothing;
  return new;
end;
$$;

create trigger collections_owner_member
  after insert on public.collections
  for each row execute function public.collection_add_owner_member();

-- Who may change a collection's items: its owner and its editors.
create or replace function public.can_edit_collection(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.collections c
    where c.id = cid and c.owner_id = (select auth.uid())
  ) or exists (
    select 1 from public.collection_editors e
    where e.collection_id = cid and e.user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_collection(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.collections c
    where c.id = cid and c.owner_id = (select auth.uid())
  );
$$;

revoke all on function public.can_edit_collection(uuid) from public;
revoke all on function public.owns_collection(uuid) from public;
grant execute on function public.can_edit_collection(uuid) to anon, authenticated;
grant execute on function public.owns_collection(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security: everything is public to read in V1.
-- ---------------------------------------------------------------------------

alter table public.collections enable row level security;
alter table public.collection_editors enable row level security;
alter table public.collection_members enable row level security;
alter table public.collection_glazes enable row level security;
alter table public.collection_clays enable row level security;

create policy "Collections are public" on public.collections for select using (true);
create policy "Members create their own collections" on public.collections for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners edit their collections" on public.collections for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Owners delete their collections" on public.collections for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "Editors are public" on public.collection_editors for select using (true);
create policy "Owners add editors" on public.collection_editors for insert to authenticated
  with check ((select public.owns_collection(collection_id)) and user_id <> (select auth.uid()));
create policy "Owners remove editors; editors can step down" on public.collection_editors for delete to authenticated
  using ((select public.owns_collection(collection_id)) or user_id = (select auth.uid()));

create policy "Memberships are public" on public.collection_members for select using (true);
create policy "Anyone joins for themselves" on public.collection_members for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Anyone leaves for themselves" on public.collection_members for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Collection glazes are public" on public.collection_glazes for select using (true);
create policy "Editors add glazes" on public.collection_glazes for insert to authenticated
  with check ((select public.can_edit_collection(collection_id)) and added_by = (select auth.uid()));
create policy "Editors change glazes" on public.collection_glazes for update to authenticated
  using ((select public.can_edit_collection(collection_id)))
  with check ((select public.can_edit_collection(collection_id)));
create policy "Editors remove glazes" on public.collection_glazes for delete to authenticated
  using ((select public.can_edit_collection(collection_id)));

create policy "Collection clays are public" on public.collection_clays for select using (true);
create policy "Editors add clays" on public.collection_clays for insert to authenticated
  with check ((select public.can_edit_collection(collection_id)) and added_by = (select auth.uid()));
create policy "Editors change clays" on public.collection_clays for update to authenticated
  using ((select public.can_edit_collection(collection_id)))
  with check ((select public.can_edit_collection(collection_id)));
create policy "Editors remove clays" on public.collection_clays for delete to authenticated
  using ((select public.can_edit_collection(collection_id)));
