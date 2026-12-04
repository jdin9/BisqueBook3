-- Milestone 1: user profiles and avatar storage.
--
-- Every auth user gets one row in public.profiles, created by a trigger when
-- they sign up. Profiles are public (anyone can read them); only the owner can
-- update their own row.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.temperature_unit as enum ('fahrenheit', 'celsius');
create type public.kiln_type as enum ('electric', 'gas', 'wood', 'other');
create type public.atmosphere as enum ('oxidation', 'reduction', 'raku', 'soda', 'wood');

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique
    constraint username_format check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text
    constraint display_name_length check (char_length(display_name) <= 60),
  bio text
    constraint bio_length check (char_length(bio) <= 500),
  avatar_url text,

  -- "My setup": used as default catalogue filters later on.
  temperature_unit public.temperature_unit not null default 'fahrenheit',
  default_cone text,
  default_atmosphere public.atmosphere,
  default_kiln_type public.kiln_type,

  -- False until the user has picked their own username (OAuth sign-ups start
  -- with a generated one and are sent to /welcome).
  onboarded boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Public profile for each user. One row per auth.users row.';

alter table public.profiles enable row level security;

create policy "Profiles are viewable by everyone"
  on public.profiles for select
  using (true);

create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No insert/delete policies: rows are created by the trigger below and
-- removed when the auth user is deleted.

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Create a profile when a user signs up
-- ---------------------------------------------------------------------------

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text := lower(nullif(trim(new.raw_user_meta_data ->> 'username'), ''));
  final_username text;
  is_onboarded boolean := false;
begin
  if requested_username is not null
     and requested_username ~ '^[a-z0-9_]{3,24}$'
     and not exists (select 1 from public.profiles where username = requested_username) then
    final_username := requested_username;
    is_onboarded := true;
  else
    -- Placeholder the user replaces on /welcome.
    final_username := 'potter_' || substr(replace(new.id::text, '-', ''), 1, 12);
  end if;

  insert into public.profiles (id, username, display_name, avatar_url, onboarded)
  values (
    new.id,
    final_username,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'name'), '')
    ),
    new.raw_user_meta_data ->> 'avatar_url',
    is_onboarded
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Username availability check (callable before sign-up, without exposing
-- anything beyond a yes/no).
-- ---------------------------------------------------------------------------

create function public.username_available(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(candidate) ~ '^[a-z0-9_]{3,24}$'
     and not exists (select 1 from public.profiles where username = lower(candidate));
$$;

grant execute on function public.username_available(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Avatar storage
-- ---------------------------------------------------------------------------
-- Public bucket; each user may only write inside a folder named after their
-- user id, e.g. avatars/<user id>/avatar-123.jpg

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "Avatar images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Users can upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can update their own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete their own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
