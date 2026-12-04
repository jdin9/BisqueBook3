-- Milestone 3: the project log.
--
-- A project is one piece's log, from greenware to done: a timeline of steps
-- (start, glaze layers, firings, notes), each with optional photos. Glaze
-- layers and firings can be added in any order. In-progress projects are
-- visible only to their creator; marking one complete (with a hero photo)
-- makes it public. Firings are their own records so a studio kiln load can
-- later be linked to many projects.

create type public.project_status as enum ('in_progress', 'complete');
create type public.project_visibility as enum ('public', 'private');
create type public.step_kind as enum ('start', 'glaze', 'firing', 'note');
create type public.firing_type as enum ('bisque', 'glaze');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  clay_body_id uuid references public.clay_bodies (id) on delete restrict,
  status public.project_status not null default 'in_progress',
  -- Public by default; private projects are a future paid feature.
  visibility public.project_visibility not null default 'public',
  hero_photo_id uuid,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_owner_idx on public.projects (owner_id, created_at desc);
create index projects_public_idx on public.projects (completed_at desc) where status = 'complete';
create index projects_clay_idx on public.projects (clay_body_id);

create trigger projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

create table public.firings (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references public.profiles (id) on delete cascade,
  firing_type public.firing_type not null,
  cone text check (cone is null or char_length(cone) <= 4),
  temperature integer check (temperature is null or temperature between 100 and 3000),
  temperature_unit public.temperature_unit,
  atmosphere public.atmosphere,
  kiln_type public.kiln_type,
  schedule_notes text check (schedule_notes is null or char_length(schedule_notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cone is not null or temperature is not null),
  check (temperature is null or temperature_unit is not null)
);

create index firings_creator_idx on public.firings (created_by);

create trigger firings_updated_at
  before update on public.firings
  for each row execute function public.set_updated_at();

create table public.project_steps (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  kind public.step_kind not null,
  happened_on date not null default current_date,
  notes text check (notes is null or char_length(notes) <= 2000),

  -- Glaze layer (kind = 'glaze')
  glaze_id uuid references public.glazes (id) on delete restrict,
  method text check (method is null or method in ('dip', 'brush', 'pour', 'spray', 'sponge', 'trail')),
  amount numeric(6, 1) check (amount is null or amount > 0),
  amount_unit text check (amount_unit is null or amount_unit in ('coats', 'seconds')),
  where_applied text[] not null default '{}',
  techniques text[] not null default '{}',

  -- Firing (kind = 'firing'), plus this piece's outcome
  firing_id uuid references public.firings (id) on delete cascade,
  kiln_position text check (kiln_position is null or char_length(kiln_position) <= 80),
  outcome_tags text[] not null default '{}',
  would_repeat boolean,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'glaze' or glaze_id is not null),
  check (kind <> 'firing' or firing_id is not null)
);

create index project_steps_project_idx on public.project_steps (project_id, happened_on, created_at);
create index project_steps_glaze_idx on public.project_steps (glaze_id) where glaze_id is not null;
create index project_steps_firing_idx on public.project_steps (firing_id) where firing_id is not null;

create trigger project_steps_updated_at
  before update on public.project_steps
  for each row execute function public.set_updated_at();

create table public.step_photos (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  step_id uuid not null references public.project_steps (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  path text not null unique,
  url text not null,
  position smallint not null default 0,
  created_at timestamptz not null default now()
);

create index step_photos_step_idx on public.step_photos (step_id, position);
create index step_photos_project_idx on public.step_photos (project_id);

alter table public.projects
  add constraint projects_hero_photo_fkey
  foreign key (hero_photo_id) references public.step_photos (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Helpers (security definer so policies can use them without recursion)
-- ---------------------------------------------------------------------------

create or replace function public.can_view_project(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = pid
      and (p.owner_id = (select auth.uid()) or (p.status = 'complete' and p.visibility = 'public'))
  );
$$;

create or replace function public.owns_project(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p where p.id = pid and p.owner_id = (select auth.uid())
  );
$$;

create or replace function public.can_view_firing(fid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.firings f where f.id = fid and f.created_by = (select auth.uid())
  ) or exists (
    select 1 from public.project_steps s
    join public.projects p on p.id = s.project_id
    where s.firing_id = fid and p.status = 'complete' and p.visibility = 'public'
  );
$$;

revoke all on function public.can_view_project(uuid) from public;
revoke all on function public.owns_project(uuid) from public;
revoke all on function public.can_view_firing(uuid) from public;
grant execute on function public.can_view_project(uuid) to anon, authenticated;
grant execute on function public.owns_project(uuid) to anon, authenticated;
grant execute on function public.can_view_firing(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.projects enable row level security;
alter table public.firings enable row level security;
alter table public.project_steps enable row level security;
alter table public.step_photos enable row level security;

create policy "Completed public projects are public; creators see their own"
  on public.projects for select
  using (owner_id = (select auth.uid()) or (status = 'complete' and visibility = 'public'));
create policy "Members start their own projects" on public.projects for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (clay_body_id is null or exists (select 1 from public.clay_bodies c where c.id = clay_body_id))
  );
create policy "Creators edit their projects" on public.projects for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (clay_body_id is null or exists (select 1 from public.clay_bodies c where c.id = clay_body_id))
    and (hero_photo_id is null or exists (
      select 1 from public.step_photos ph where ph.id = hero_photo_id and ph.project_id = projects.id))
  );
create policy "Creators delete their projects" on public.projects for delete to authenticated
  using (owner_id = (select auth.uid()));

-- The creator check is inline so a firing can be read back as it's inserted.
create policy "Firings on public projects are public; creators see their own"
  on public.firings for select using (created_by = (select auth.uid()) or (select public.can_view_firing(id)));
create policy "Members log their own firings" on public.firings for insert to authenticated
  with check (created_by = (select auth.uid()));
create policy "Creators edit their firings" on public.firings for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy "Creators delete their firings" on public.firings for delete to authenticated
  using (created_by = (select auth.uid()));

create policy "Steps follow their project" on public.project_steps for select
  using ((select public.can_view_project(project_id)));
create policy "Creators add steps" on public.project_steps for insert to authenticated
  with check (
    (select public.owns_project(project_id))
    and (glaze_id is null or exists (select 1 from public.glazes g where g.id = glaze_id))
    and (firing_id is null or exists (
      select 1 from public.firings f where f.id = firing_id and f.created_by = (select auth.uid())))
  );
create policy "Creators edit steps" on public.project_steps for update to authenticated
  using ((select public.owns_project(project_id)))
  with check (
    (select public.owns_project(project_id))
    and (glaze_id is null or exists (select 1 from public.glazes g where g.id = glaze_id))
    and (firing_id is null or exists (
      select 1 from public.firings f where f.id = firing_id and f.created_by = (select auth.uid())))
  );
create policy "Creators delete steps" on public.project_steps for delete to authenticated
  using ((select public.owns_project(project_id)));

create policy "Photos follow their project" on public.step_photos for select
  using ((select public.can_view_project(project_id)));
create policy "Creators add photos" on public.step_photos for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (select public.owns_project(project_id))
    and exists (select 1 from public.project_steps s where s.id = step_id and s.project_id = step_photos.project_id)
    and path like (select auth.uid())::text || '/%'
  );
create policy "Creators reorder photos" on public.step_photos for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Creators delete photos" on public.step_photos for delete to authenticated
  using (owner_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Photo storage
-- ---------------------------------------------------------------------------
-- Photos are resized and stripped of location data in the browser before
-- upload. Files live at project-photos/<user id>/<random id>.jpg. The bucket
-- is public so completed projects load fast; file names are random and only
-- the owner can list their folder, so in-progress photos can't be browsed.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-photos', 'project-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Members list their own project photos"
  on storage.objects for select to authenticated
  using (bucket_id = 'project-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Members upload their own project photos"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'project-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Members delete their own project photos"
  on storage.objects for delete to authenticated
  using (bucket_id = 'project-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
