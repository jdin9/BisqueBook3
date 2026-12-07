-- Social media handles on profiles, so 4 Pottery can tag members when it
-- shares their work. Each member chooses whether they show on their profile;
-- admins always see them. Members under 18 (or with no birthday on file)
-- can't add them. Kept in their own table so private handles are never
-- readable through profiles.

create or replace function public.is_adult_member(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.member_ages a
    where a.user_id = uid and a.birth_date <= current_date - interval '18 years'
  );
$$;
revoke all on function public.is_adult_member(uuid) from public;
grant execute on function public.is_adult_member(uuid) to anon, authenticated;

create table public.member_socials (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  instagram text check (instagram is null or instagram ~ '^[A-Za-z0-9._]{1,30}$'),
  tiktok text check (tiktok is null or tiktok ~ '^[A-Za-z0-9._]{2,24}$'),
  facebook text check (facebook is null or facebook ~ '^[A-Za-z0-9.]{1,50}$'),
  threads text check (threads is null or threads ~ '^[A-Za-z0-9._]{1,30}$'),
  youtube text check (youtube is null or youtube ~ '^[A-Za-z0-9._-]{3,30}$'),
  public boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.member_socials enable row level security;

create policy "Members, admins, and everyone when public" on public.member_socials for select
  using (
    user_id = (select auth.uid())
    or (select public.is_admin())
    or (public and public.is_adult_member(user_id))
  );
create policy "Adults add their own" on public.member_socials for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_adult_member(user_id));
create policy "Adults change their own" on public.member_socials for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.is_adult_member(user_id));
create policy "Members remove their own" on public.member_socials for delete to authenticated
  using (user_id = (select auth.uid()));

-- Deleting an account but keeping its posts ("Former member") also removes
-- its handles (deleting everything removes them with the profile).
create or replace function public.forget_socials_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.member_socials where user_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.forget_socials_on_delete() from public;
create trigger profiles_forget_socials after update of deleted_at on public.profiles
  for each row execute function public.forget_socials_on_delete();
