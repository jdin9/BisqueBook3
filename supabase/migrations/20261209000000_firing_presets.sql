-- Studio firings: a collection's standard firings (e.g. "Bisque, cone 04" and
-- "Glaze, cone 6"). Members pick one when logging a firing and every detail
-- fills in. Public to read; the owner and editors manage them.

create table public.collection_firings (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.collections (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  firing_type public.firing_type not null,
  cone text check (cone is null or char_length(cone) <= 4),
  temperature integer check (temperature is null or temperature between 100 and 3000),
  temperature_unit public.temperature_unit,
  atmosphere public.atmosphere,
  kiln_type public.kiln_type,
  schedule_notes text check (schedule_notes is null or char_length(schedule_notes) <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cone is not null or temperature is not null),
  check (temperature is null or temperature_unit is not null)
);

create index collection_firings_collection_idx on public.collection_firings (collection_id, created_at);

create trigger collection_firings_updated_at
  before update on public.collection_firings
  for each row execute function public.set_updated_at();

alter table public.collection_firings enable row level security;

create policy "Studio firings are public" on public.collection_firings for select using (true);
create policy "Editors add studio firings" on public.collection_firings for insert to authenticated
  with check ((select public.can_edit_collection(collection_id)) and created_by = (select auth.uid()));
create policy "Editors change studio firings" on public.collection_firings for update to authenticated
  using ((select public.can_edit_collection(collection_id)))
  with check ((select public.can_edit_collection(collection_id)));
create policy "Editors remove studio firings" on public.collection_firings for delete to authenticated
  using ((select public.can_edit_collection(collection_id)));
