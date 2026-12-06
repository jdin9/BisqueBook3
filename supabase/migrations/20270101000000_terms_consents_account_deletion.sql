-- Terms of Service and Privacy Policy: who agreed to which version, who
-- said yes to marketing email, who lets 4 Pottery use their photos as
-- examples in ads for the Mudroom, and deleting an account (everything, or
-- keep the posts with the name taken off).

create table public.member_consents (
  user_id uuid primary key references auth.users (id) on delete cascade,
  terms_version text,
  terms_accepted_at timestamptz,
  marketing_email boolean not null default false,
  marketing_email_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.member_consents enable row level security;
create policy "People see their own consents" on public.member_consents for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "People record their consents" on public.member_consents for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "People change their consents" on public.member_consents for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Photos as examples in 4 Pottery's ads for the Mudroom: off unless they say yes; changeable any time.
alter table public.profiles
  add column photos_for_ads boolean not null default false,
  add column photos_for_ads_at timestamptz,
  -- Set when someone deleted their account but kept their posts ("Former member").
  add column deleted_at timestamptz;

-- What was agreed at sign-up (email sign-up passes it with the account).
create or replace function public.handle_new_user_consents()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  if nullif(m ->> 'terms_version', '') is not null then
    insert into public.member_consents (user_id, terms_version, terms_accepted_at, marketing_email, marketing_email_at)
    values (new.id, m ->> 'terms_version', now(), coalesce((m ->> 'marketing_email')::boolean, false),
            case when coalesce((m ->> 'marketing_email')::boolean, false) then now() end)
    on conflict do nothing;
  end if;
  if coalesce((m ->> 'photos_for_ads')::boolean, false) then
    update public.profiles set photos_for_ads = true, photos_for_ads_at = now() where id = new.id;
  end if;
  return new;
exception when others then
  return new;
end;
$$;
revoke all on function public.handle_new_user_consents() from public;
create trigger on_auth_user_created_consents after insert on auth.users
  for each row execute function public.handle_new_user_consents();

-- Deleting your own account.
--   p_keep_posts false: everything goes (projects, photos, collections, saves, follows, ratings...).
--   p_keep_posts true:  projects, recipes and ratings stay, shown as "Former member"; the email,
--                       birthday, name, bio, photo, follows, saves and memberships go, and the
--                       account can't be signed in to again.
-- Photo files in storage are removed by the app first (it can reach the member's own folders).
create or replace function public.delete_my_account(p_keep_posts boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  r record;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_keep_posts then
    update public.profiles set
      username = 'former_' || substr(replace(me::text, '-', ''), 1, 10),
      display_name = 'Former member', bio = null, avatar_url = null,
      photos_for_ads = false, photos_for_ads_at = null, deleted_at = now()
    where id = me;
    delete from public.profile_holds where user_id = me;
    delete from public.member_ages where user_id = me;
    delete from public.member_consents where user_id = me;
    delete from public.follows where follower_id = me or followee_id = me;
    delete from public.saved_folders where owner_id = me;
    delete from public.saved_results where owner_id = me;
    delete from public.notifications where user_id = me or actor_id = me;
    delete from public.reports where reporter_id = me;
    delete from public.collection_members where user_id = me;
    delete from public.collection_editors where user_id = me;
    delete from public.admins where user_id = me;
    delete from auth.identities where user_id = me;
    delete from auth.sessions where user_id = me;
    update auth.users set
      email = null, phone = null, encrypted_password = '', email_change = '', phone_change = '',
      raw_user_meta_data = '{}'::jsonb, banned_until = 'infinity'
    where id = me;
  else
    -- Their own pieces and collections first, so their recipes are free to go.
    delete from public.projects where owner_id = me;
    delete from public.collections where owner_id = me;
    -- Their recipes: gone, unless someone else's piece uses one (then it stays, with no maker).
    for r in select id from public.glazes where recipe_owner = me loop
      begin
        delete from public.glazes where id = r.id;
      exception when foreign_key_violation then
        null;
      end;
    end loop;
    for r in select id from public.clay_bodies where recipe_owner = me loop
      begin
        delete from public.clay_bodies where id = r.id;
      exception when foreign_key_violation then
        null;
      end;
    end loop;
    delete from auth.users where id = me;
  end if;
end;
$$;
revoke all on function public.delete_my_account(boolean) from public;
grant execute on function public.delete_my_account(boolean) to authenticated;
