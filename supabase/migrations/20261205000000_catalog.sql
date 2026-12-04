-- Milestone 2a: admins, private testing mode, and the glaze and clay catalog.

-- ---------------------------------------------------------------------------
-- Admins
-- ---------------------------------------------------------------------------
-- Nobody can make themselves an admin from the app: there are no insert or
-- update policies. Add one in the SQL editor:
--   insert into public.admins (user_id)
--   select id from public.profiles where username = 'your_username';

create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

create policy "Admins can see who the admins are"
  on public.admins for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Site settings (one row): private testing mode
-- ---------------------------------------------------------------------------
-- While invite_code is set, signing up needs that code and the site asks
-- search engines not to list it. Clearing it opens the Mudroom to everyone.

create table public.site_settings (
  id boolean primary key default true check (id),
  invite_code text check (invite_code is null or char_length(invite_code) between 4 and 40),
  updated_at timestamptz not null default now()
);

insert into public.site_settings (invite_code) values ('mudroom-studio');

alter table public.site_settings enable row level security;

create policy "Admins can read site settings"
  on public.site_settings for select to authenticated
  using ((select public.is_admin()));

create policy "Admins can change site settings"
  on public.site_settings for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

create trigger site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

-- Anyone may ask whether the site is private, never what the code is.
create or replace function public.site_is_private()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select invite_code is not null from public.site_settings), false);
$$;

create or replace function public.invite_code_ok(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select invite_code is null
         or lower(trim(candidate)) = lower(invite_code)
       from public.site_settings),
    true);
$$;

revoke all on function public.site_is_private() from public;
revoke all on function public.invite_code_ok(text) from public;
grant execute on function public.site_is_private() to anon, authenticated;
grant execute on function public.invite_code_ok(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------

create type public.catalog_status as enum ('approved', 'pending', 'rejected');
create type public.glaze_kind as enum ('glaze', 'underglaze');
create type public.clay_kind as enum ('stoneware', 'porcelain', 'earthenware', 'raku', 'other');

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  website text check (website is null or website ~ '^https?://'),
  created_at timestamptz not null default now()
);

create unique index brands_name_key on public.brands (lower(name));

create table public.glazes (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete restrict,
  line text check (line is null or char_length(line) between 1 and 80),
  name text not null check (char_length(name) between 1 and 120),
  code text check (code is null or char_length(code) between 1 and 40),
  kind public.glaze_kind not null default 'glaze',
  cones text[] not null default '{}',
  finishes text[] not null default '{}',
  colours text[] not null default '{}',
  retired boolean not null default false,
  status public.catalog_status not null default 'approved',
  source_url text,
  -- Lower-case text to search: line, name and code, plus the code without
  -- punctuation so "pc20" finds "PC-20".
  search text generated always as (lower(
    coalesce(line, '') || ' ' || name || ' ' || coalesce(code, '') || ' ' ||
    regexp_replace(coalesce(code, ''), '[^a-zA-Z0-9]', '', 'g'))) stored,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index glazes_identity_key on public.glazes
  (brand_id, lower(coalesce(line, '')), lower(name), lower(coalesce(code, '')));
create index glazes_brand_idx on public.glazes (brand_id);
create index glazes_code_idx on public.glazes (lower(code));

create table public.clay_bodies (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete restrict,
  line text check (line is null or char_length(line) between 1 and 80),
  name text not null check (char_length(name) between 1 and 120),
  code text check (code is null or char_length(code) between 1 and 40),
  kind public.clay_kind not null default 'stoneware',
  cones text[] not null default '{}',
  colours text[] not null default '{}',
  retired boolean not null default false,
  status public.catalog_status not null default 'approved',
  source_url text,
  -- Lower-case text to search: line, name and code, plus the code without
  -- punctuation so "pc20" finds "PC-20".
  search text generated always as (lower(
    coalesce(line, '') || ' ' || name || ' ' || coalesce(code, '') || ' ' ||
    regexp_replace(coalesce(code, ''), '[^a-zA-Z0-9]', '', 'g'))) stored,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index clay_bodies_identity_key on public.clay_bodies
  (brand_id, lower(coalesce(line, '')), lower(name), lower(coalesce(code, '')));
create index clay_bodies_brand_idx on public.clay_bodies (brand_id);

create trigger glazes_updated_at
  before update on public.glazes
  for each row execute function public.set_updated_at();

create trigger clay_bodies_updated_at
  before update on public.clay_bodies
  for each row execute function public.set_updated_at();

alter table public.brands enable row level security;
alter table public.glazes enable row level security;
alter table public.clay_bodies enable row level security;

-- Everyone can read the catalog; admins also see pending suggestions.
create policy "Brands are public" on public.brands for select using (true);

create policy "Approved glazes are public" on public.glazes for select
  using (status = 'approved' or (select public.is_admin()));

create policy "Approved clay bodies are public" on public.clay_bodies for select
  using (status = 'approved' or (select public.is_admin()));

-- Only admins change the catalog (for now).
create policy "Admins add brands" on public.brands for insert to authenticated
  with check ((select public.is_admin()));
create policy "Admins edit brands" on public.brands for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete brands" on public.brands for delete to authenticated
  using ((select public.is_admin()));

create policy "Admins add glazes" on public.glazes for insert to authenticated
  with check ((select public.is_admin()));
create policy "Admins edit glazes" on public.glazes for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete glazes" on public.glazes for delete to authenticated
  using ((select public.is_admin()));

create policy "Admins add clay bodies" on public.clay_bodies for insert to authenticated
  with check ((select public.is_admin()));
create policy "Admins edit clay bodies" on public.clay_bodies for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete clay bodies" on public.clay_bodies for delete to authenticated
  using ((select public.is_admin()));
