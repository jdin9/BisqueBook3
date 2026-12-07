-- Keeping the Mudroom right for kids, without stopping anyone posting.
--
-- * Members give their birthday when they join (13 and up). It's private.
-- * A project can be tagged 18+ ("not suitable for kids"). 18+ projects are
--   seen only by their owner, admins, the managers of the owner's studios
--   (to load the kiln), and adults who turned on "Show 18+ projects".
-- * Anyone signed in can report a project, profile, recipe or collection.
--   Two people reporting a project as 18+ tags it 18+. Two people reporting
--   a project for anything else hides it until an admin looks; for a profile,
--   its photo, display name and bio are held back. Recipes and collections
--   go to the admin queue (other people's projects use them).

-- ---------------------------------------------------------------------------
-- Ages
-- ---------------------------------------------------------------------------

create table public.member_ages (
  user_id uuid primary key references auth.users (id) on delete cascade,
  birth_date date not null,
  show_mature boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.member_ages enable row level security;
create policy "People see their own age settings" on public.member_ages for select to authenticated
  using (user_id = (select auth.uid()));
create policy "People add their birthday" on public.member_ages for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "People change their 18+ setting" on public.member_ages for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- 13 and up; the birthday can't be changed once given (only the 18+ setting).
create or replace function public.check_member_age()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.birth_date > current_date - interval '13 years' or new.birth_date < date '1900-01-01' then
    raise exception 'too_young' using errcode = 'check_violation';
  end if;
  if tg_op = 'UPDATE' and new.birth_date <> old.birth_date and current_user not in ('postgres', 'service_role') then
    raise exception 'birthday_locked' using errcode = 'check_violation';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
create trigger member_ages_check before insert or update on public.member_ages
  for each row execute function public.check_member_age();

-- The birthday given at sign-up (email sign-up passes it with the account).
create or replace function public.handle_new_user_age()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  b date;
begin
  begin
    b := (new.raw_user_meta_data ->> 'birth_date')::date;
  exception when others then
    b := null;
  end;
  if b is not null and b <= current_date - interval '13 years' and b >= date '1900-01-01' then
    insert into public.member_ages (user_id, birth_date) values (new.id, b) on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke all on function public.handle_new_user_age() from public;
create trigger on_auth_user_created_age after insert on auth.users
  for each row execute function public.handle_new_user_age();

-- Whether the person looking is an adult who asked to see 18+ projects.
create or replace function public.sees_mature()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.member_ages a
    where a.user_id = (select auth.uid()) and a.show_mature and a.birth_date <= current_date - interval '18 years'
  );
$$;
grant execute on function public.sees_mature() to anon, authenticated;

-- Whether the person looking runs a studio this potter belongs to.
create or replace function public.manages_potter(potter uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.collection_members m
    join public.collections c on c.id = m.collection_id and c.is_studio
    where m.user_id = potter
      and (c.owner_id = (select auth.uid())
           or exists (select 1 from public.collection_editors e where e.collection_id = c.id and e.user_id = (select auth.uid())))
  );
$$;
grant execute on function public.manages_potter(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 18+ and hidden projects
-- ---------------------------------------------------------------------------

alter table public.projects
  add column mature boolean not null default false,
  -- Who tagged it: the owner (who can untag it), reports or an admin (who can't be overruled by the owner).
  add column mature_source text check (mature_source in ('owner', 'reports', 'admin')),
  -- Hidden by reports until an admin decides.
  add column hidden_at timestamptz;

-- Owners tag and untag their own; a tag from reports or an admin stays, and
-- only moderation hides or shows a project.
create or replace function public.guard_project_moderation()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  moderating boolean := coalesce(current_setting('mudroom.moderating', true), '') = 'on' or (select public.is_admin());
begin
  if moderating then
    return new;
  end if;
  new.hidden_at := old.hidden_at;
  if old.mature and old.mature_source in ('reports', 'admin') then
    new.mature := true;
    new.mature_source := old.mature_source;
  elsif new.mature is distinct from old.mature then
    new.mature_source := case when new.mature then 'owner' end;
  else
    new.mature_source := old.mature_source;
  end if;
  return new;
end;
$$;
create trigger projects_guard_moderation before update on public.projects
  for each row execute function public.guard_project_moderation();

create or replace function public.guard_project_moderation_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.hidden_at := null;
  new.mature_source := case when new.mature then 'owner' end;
  return new;
end;
$$;
create trigger projects_guard_moderation_insert before insert on public.projects
  for each row execute function public.guard_project_moderation_insert();

drop policy "Public projects are public; creators see their own" on public.projects;
create policy "Projects are public, apart from 18+ and hidden ones" on public.projects for select
  using (
    owner_id = (select auth.uid())
    or (visibility = 'public' and hidden_at is null and (not mature or (select public.sees_mature())))
    or (select public.is_admin())
    or public.manages_potter(owner_id)
  );

create or replace function public.can_view_project(pid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = pid and (
      p.owner_id = (select auth.uid())
      or (p.visibility = 'public' and p.hidden_at is null and (not p.mature or public.sees_mature()))
      or public.is_admin()
      or public.manages_potter(p.owner_id)
    )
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
    where s.firing_id = fid and public.can_view_project(s.project_id)
  );
$$;

-- ---------------------------------------------------------------------------
-- Profiles held back
-- ---------------------------------------------------------------------------

create table public.profile_holds (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  display_name text,
  bio text,
  avatar_url text,
  held_at timestamptz not null default now()
);
alter table public.profile_holds enable row level security;
create policy "Admins see held profiles" on public.profile_holds for select to authenticated
  using ((select public.is_admin()) or user_id = (select auth.uid()));

-- While held, the photo, display name and bio can't be changed (except by moderation).
create or replace function public.guard_held_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(current_setting('mudroom.moderating', true), '') = 'on' or public.is_admin() then
    return new;
  end if;
  if exists (select 1 from public.profile_holds h where h.user_id = new.id)
     and (new.display_name, new.bio, new.avatar_url) is distinct from (old.display_name, old.bio, old.avatar_url) then
    raise exception 'profile_under_review' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_held before update on public.profiles
  for each row execute function public.guard_held_profile();

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  target_kind text not null check (target_kind in ('project', 'profile', 'recipe', 'collection')),
  target_id uuid not null,
  reason text not null check (reason in ('mature', 'harassment', 'spam', 'stolen', 'other')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references public.profiles (id) on delete set null,
  resolution text,
  unique (reporter_id, target_kind, target_id)
);
create index reports_open_idx on public.reports (target_kind, target_id) where resolved_at is null;
alter table public.reports enable row level security;
create policy "People report things" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and resolved_at is null);
create policy "Reporters see their reports; admins see all" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select public.is_admin()));

-- Who owns what's reported (null: it doesn't exist).
create or replace function public.report_target_owner(p_kind text, p_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select case p_kind
    when 'project' then (select owner_id from public.projects where id = p_id)
    when 'profile' then (select id from public.profiles where id = p_id)
    when 'recipe' then (select recipe_owner from public.glazes where id = p_id)
    when 'collection' then (select owner_id from public.collections where id = p_id)
  end;
$$;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'kiln_loaded', 'fired', 'problem', 'follow', 'saved', 'suggestion', 'tagged_mature', 'hidden', 'profile_held',
  'feedback_reply'));  -- added by 20270102 (feedback); listed here so running this file late doesn't drop it

create or replace function public.hold_profile(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('mudroom.moderating', 'on', true);
  insert into public.profile_holds (user_id, display_name, bio, avatar_url)
  select id, display_name, bio, avatar_url from public.profiles where id = p_user
  on conflict (user_id) do nothing;
  update public.profiles set display_name = null, bio = null, avatar_url = null where id = p_user;
  perform set_config('mudroom.moderating', '', true);
end;
$$;
revoke all on function public.hold_profile(uuid) from public;

-- A new report: check it, then act at two.
create or replace function public.apply_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid := public.report_target_owner(new.target_kind, new.target_id);
  mature_n int;
  other_n int;
begin
  if owner is null then
    raise exception 'not_found' using errcode = 'foreign_key_violation';
  end if;
  if owner = new.reporter_id then
    raise exception 'own_content' using errcode = 'check_violation';
  end if;
  select count(*) filter (where reason = 'mature'), count(*) filter (where reason <> 'mature')
    into mature_n, other_n
  from public.reports where target_kind = new.target_kind and target_id = new.target_id and resolved_at is null;

  perform set_config('mudroom.moderating', 'on', true);
  if new.target_kind = 'project' then
    if new.reason = 'mature' and mature_n >= 2 then
      update public.projects set mature = true, mature_source = 'reports' where id = new.target_id and not mature;
      if found then
        insert into public.notifications (user_id, kind, project_id) values (owner, 'tagged_mature', new.target_id);
      end if;
    elsif new.reason <> 'mature' and other_n >= 2 then
      update public.projects set hidden_at = now() where id = new.target_id and hidden_at is null;
      if found then
        insert into public.notifications (user_id, kind, project_id) values (owner, 'hidden', new.target_id);
      end if;
    end if;
  elsif new.target_kind = 'profile' and mature_n + other_n >= 2
        and not exists (select 1 from public.profile_holds where user_id = new.target_id) then
    perform public.hold_profile(new.target_id);
    insert into public.notifications (user_id, kind) values (owner, 'profile_held');
  end if;
  perform set_config('mudroom.moderating', '', true);
  return new;
end;
$$;
revoke all on function public.apply_report() from public;
create trigger reports_apply after insert on public.reports
  for each row execute function public.apply_report();

-- Admins settle everything reported about one thing:
--   dismiss: it's fine (undo what reports did)
--   mature:  tag it 18+ (projects) and show it
--   hide:    keep it hidden (projects), or drop the held photo, name and bio (profiles)
--   handled: dealt with another way (edited, deleted)
create or replace function public.resolve_reports(p_kind text, p_target uuid, p_action text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  h public.profile_holds;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_action not in ('dismiss', 'mature', 'hide', 'handled') then
    raise exception 'unknown action';
  end if;
  perform set_config('mudroom.moderating', 'on', true);
  if p_kind = 'project' then
    if p_action = 'dismiss' then
      update public.projects set hidden_at = null,
        mature = case when mature_source = 'reports' then false else mature end,
        mature_source = case when mature_source = 'reports' then null else mature_source end
      where id = p_target;
    elsif p_action = 'mature' then
      update public.projects set mature = true, mature_source = 'admin', hidden_at = null where id = p_target;
    elsif p_action = 'hide' then
      update public.projects set hidden_at = coalesce(hidden_at, now()) where id = p_target;
    end if;
  elsif p_kind = 'profile' then
    select * into h from public.profile_holds where user_id = p_target;
    if found and p_action = 'dismiss' then
      update public.profiles set display_name = h.display_name, bio = h.bio, avatar_url = h.avatar_url where id = p_target;
    elsif p_action = 'hide' and not found then
      update public.profiles set display_name = null, bio = null, avatar_url = null where id = p_target;
    end if;
    delete from public.profile_holds where user_id = p_target;
  end if;
  update public.reports set resolved_at = now(), resolved_by = (select auth.uid()), resolution = p_action
  where target_kind = p_kind and target_id = p_target and resolved_at is null;
  perform set_config('mudroom.moderating', '', true);
end;
$$;
revoke all on function public.resolve_reports(text, uuid, text) from public;
grant execute on function public.resolve_reports(text, uuid, text) to authenticated;

-- Admins remove a reported project outright.
create or replace function public.admin_delete_project(p_project uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.reports set resolved_at = now(), resolved_by = (select auth.uid()), resolution = 'deleted'
  where target_kind = 'project' and target_id = p_project and resolved_at is null;
  delete from public.projects where id = p_project;
end;
$$;
revoke all on function public.admin_delete_project(uuid) from public;
grant execute on function public.admin_delete_project(uuid) to authenticated;
