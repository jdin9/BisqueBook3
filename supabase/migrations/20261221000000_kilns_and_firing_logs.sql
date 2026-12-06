-- Studio kilns and firing logs.
--
-- A studio lists its kilns (with their switches, for manual kilns, and when
-- the elements were last replaced). Each kiln load can say which kiln it was
-- fired in and keep a firing log: when it was started, switch changes,
-- temperature readings, venting, notes and when it shut off, plus witness
-- cone results and photos. Kept as plain rows so analytics (ramp rates over
-- time, element wear) can be added later.
--
-- The studio's owner and managers write the log; members can read it.

create table public.studio_kilns (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kiln_type public.kiln_type,
  controller text not null default 'manual' check (controller in ('manual', 'digital', 'kiln_sitter', 'other')),
  -- Switch names on a manual kiln, top to bottom, e.g. {Top, Middle, Bottom}.
  switches text[] not null default '{}' check (cardinality(switches) <= 8),
  elements_replaced_on date,
  notes text check (notes is null or char_length(notes) <= 1000),
  retired boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index studio_kilns_collection_idx on public.studio_kilns (collection_id, name);

create trigger studio_kilns_updated_at
  before update on public.studio_kilns
  for each row execute function public.set_updated_at();

alter table public.kiln_loads add column kiln_id uuid references public.studio_kilns (id) on delete set null;
create index kiln_loads_kiln_idx on public.kiln_loads (kiln_id, fired_on) where kiln_id is not null;

create type public.kiln_event_kind as enum ('start', 'switch', 'temperature', 'vent', 'note', 'shutoff');

create table public.kiln_load_events (
  id uuid primary key default gen_random_uuid(),
  load_id uuid not null references public.kiln_loads (id) on delete cascade,
  kind public.kiln_event_kind not null,
  at timestamptz not null,
  temperature numeric(6, 1) check (temperature is null or temperature between -50 and 3000),
  temperature_unit public.temperature_unit,
  switch_name text check (switch_name is null or char_length(switch_name) <= 40),
  switch_setting text check (switch_setting is null or char_length(switch_setting) <= 20),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (kind <> 'temperature' or temperature is not null),
  check (temperature is null or temperature_unit is not null),
  check (kind <> 'switch' or switch_setting is not null)
);

create index kiln_load_events_load_idx on public.kiln_load_events (load_id, at);

create type public.witness_cone_result as enum ('standing', 'starting', 'half', 'touching', 'over');

create table public.kiln_load_cones (
  id uuid primary key default gen_random_uuid(),
  load_id uuid not null references public.kiln_loads (id) on delete cascade,
  position text check (position is null or char_length(position) <= 40),
  cone text not null check (char_length(cone) between 1 and 4),
  result public.witness_cone_result not null,
  note text check (note is null or char_length(note) <= 300),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index kiln_load_cones_load_idx on public.kiln_load_cones (load_id, created_at);

-- Photos (witness cones, the loaded kiln…) are uploaded like project photos,
-- to the uploader's own folder in project-photos.
create table public.kiln_load_photos (
  id uuid primary key default gen_random_uuid(),
  load_id uuid not null references public.kiln_loads (id) on delete cascade,
  path text not null,
  url text not null,
  caption text check (caption is null or char_length(caption) <= 200),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index kiln_load_photos_load_idx on public.kiln_load_photos (load_id, created_at);

-- Studio members (and managers) can read a kiln's details and a load's log.
create or replace function public.in_studio(cid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.can_edit_collection(cid) or public.is_collection_member(cid);
$$;

revoke all on function public.in_studio(uuid) from public;
grant execute on function public.in_studio(uuid) to authenticated;

alter table public.studio_kilns enable row level security;
alter table public.kiln_load_events enable row level security;
alter table public.kiln_load_cones enable row level security;
alter table public.kiln_load_photos enable row level security;

create policy "Studio members see the kilns" on public.studio_kilns for select to authenticated
  using ((select public.in_studio(collection_id)));
create policy "Managers add kilns" on public.studio_kilns for insert to authenticated
  with check ((select public.can_edit_collection(collection_id)) and (select public.is_studio(collection_id)));
create policy "Managers change kilns" on public.studio_kilns for update to authenticated
  using ((select public.can_edit_collection(collection_id)))
  with check ((select public.can_edit_collection(collection_id)));
create policy "Managers remove kilns" on public.studio_kilns for delete to authenticated
  using ((select public.can_edit_collection(collection_id)));

-- The three log tables share their rules: members read, managers write.
create policy "Studio members read the log" on public.kiln_load_events for select to authenticated
  using ((select public.in_studio(public.kiln_load_collection(load_id))));
create policy "Managers write the log" on public.kiln_load_events for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.can_edit_collection(public.kiln_load_collection(load_id))));
create policy "Managers fix the log" on public.kiln_load_events for update to authenticated
  using ((select public.can_edit_collection(public.kiln_load_collection(load_id))))
  with check ((select public.can_edit_collection(public.kiln_load_collection(load_id))));
create policy "Managers delete from the log" on public.kiln_load_events for delete to authenticated
  using ((select public.can_edit_collection(public.kiln_load_collection(load_id))));

create policy "Studio members read cone results" on public.kiln_load_cones for select to authenticated
  using ((select public.in_studio(public.kiln_load_collection(load_id))));
create policy "Managers record cone results" on public.kiln_load_cones for insert to authenticated
  with check (created_by = (select auth.uid()) and (select public.can_edit_collection(public.kiln_load_collection(load_id))));
create policy "Managers delete cone results" on public.kiln_load_cones for delete to authenticated
  using ((select public.can_edit_collection(public.kiln_load_collection(load_id))));

create policy "Studio members see firing photos" on public.kiln_load_photos for select to authenticated
  using ((select public.in_studio(public.kiln_load_collection(load_id))));
create policy "Managers add firing photos from their own folder" on public.kiln_load_photos for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and split_part(path, '/', 1) = (select auth.uid())::text
    and (select public.can_edit_collection(public.kiln_load_collection(load_id)))
  );
create policy "Managers remove firing photos" on public.kiln_load_photos for delete to authenticated
  using ((select public.can_edit_collection(public.kiln_load_collection(load_id))));

-- Members can see the whole kiln load (not just ones with their pieces), so
-- the log makes sense to them.
create policy "Studio members see all its kiln loads" on public.kiln_loads for select to authenticated
  using ((select public.in_studio(collection_id)));

-- Which kiln a load was fired in can be set or fixed at any time, even after
-- firing (load rows are otherwise locked once fired).
create or replace function public.set_kiln_load_kiln(p_load uuid, p_kiln uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  cid uuid := public.kiln_load_collection(p_load);
begin
  if cid is null or not public.can_edit_collection(cid) then
    raise exception 'Only the studio''s owner and managers can change this' using errcode = '42501';
  end if;
  if p_kiln is not null and not exists (select 1 from public.studio_kilns k where k.id = p_kiln and k.collection_id = cid) then
    raise exception 'That kiln isn''t in this studio' using errcode = '22023';
  end if;
  update public.kiln_loads set kiln_id = p_kiln where id = p_load;
end;
$$;

revoke all on function public.set_kiln_load_kiln(uuid, uuid) from public;
grant execute on function public.set_kiln_load_kiln(uuid, uuid) to authenticated;

-- Keep logs a sensible size.
create or replace function public.kiln_log_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_table_name = 'kiln_load_events'
     and (select count(*) from public.kiln_load_events where load_id = new.load_id) >= 1000 then
    raise exception 'A firing log holds up to 1,000 entries' using errcode = '54000';
  elsif tg_table_name = 'kiln_load_cones'
     and (select count(*) from public.kiln_load_cones where load_id = new.load_id) >= 50 then
    raise exception 'Up to 50 witness cones per load' using errcode = '54000';
  elsif tg_table_name = 'kiln_load_photos'
     and (select count(*) from public.kiln_load_photos where load_id = new.load_id) >= 30 then
    raise exception 'Up to 30 photos per load' using errcode = '54000';
  end if;
  return new;
end;
$$;

create trigger kiln_load_events_limit before insert on public.kiln_load_events
  for each row execute function public.kiln_log_limit();
create trigger kiln_load_cones_limit before insert on public.kiln_load_cones
  for each row execute function public.kiln_log_limit();
create trigger kiln_load_photos_limit before insert on public.kiln_load_photos
  for each row execute function public.kiln_log_limit();
