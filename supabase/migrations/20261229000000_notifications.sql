-- Notifications: what happened to your pieces and your collections, while you
-- were away. Written by triggers (never by people directly), read by their
-- recipient, who marks them read and can clear them. Nobody is notified of
-- their own actions.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('kiln_loaded', 'fired', 'problem', 'follow', 'saved', 'suggestion')),
  actor_id uuid references public.profiles (id) on delete cascade,
  project_id uuid references public.projects (id) on delete cascade,
  step_id uuid references public.project_steps (id) on delete cascade,
  collection_id uuid references public.collections (id) on delete cascade,
  load_id uuid references public.kiln_loads (id) on delete cascade,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;
create policy "People see their own notifications" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "People clear their own notifications" on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.mark_notifications_read()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now()
  where user_id = (select auth.uid()) and read_at is null;
$$;
revoke all on function public.mark_notifications_read() from public;
grant execute on function public.mark_notifications_read() to authenticated;

-- A piece put in a kiln load (or added to one already fired).
create or replace function public.notify_kiln_item()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  l public.kiln_loads;
begin
  select p.owner_id into owner from public.projects p where p.id = new.project_id;
  select * into l from public.kiln_loads where id = new.load_id;
  if owner is not null and owner is distinct from new.added_by then
    insert into public.notifications (user_id, kind, actor_id, project_id, collection_id, load_id)
    values (owner, case when l.status = 'fired' then 'fired' else 'kiln_loaded' end, new.added_by, new.project_id, l.collection_id, l.id);
  end if;
  return new;
end;
$$;
create trigger kiln_load_items_notify after insert on public.kiln_load_items
  for each row execute function public.notify_kiln_item();

-- A load fired: everyone with a piece in it.
create or replace function public.notify_kiln_fired()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'loading' and new.status = 'fired' then
    insert into public.notifications (user_id, kind, actor_id, project_id, collection_id, load_id)
    select p.owner_id, 'fired', new.fired_by, p.id, new.collection_id, new.id
    from public.kiln_load_items i join public.projects p on p.id = i.project_id
    where i.load_id = new.id and p.owner_id is distinct from new.fired_by;
  end if;
  return new;
end;
$$;
create trigger kiln_loads_notify_fired after update of status on public.kiln_loads
  for each row execute function public.notify_kiln_fired();

-- A problem reported with a piece (a change replaces the unread one).
create or replace function public.notify_kiln_problem()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  cid uuid;
begin
  if (new.problems, new.problem_note, new.problem_photos) is not distinct from (old.problems, old.problem_note, old.problem_photos)
     or (cardinality(new.problems) = 0 and new.problem_note is null and cardinality(new.problem_photos) = 0) then
    return new;
  end if;
  select p.owner_id into owner from public.projects p where p.id = new.project_id;
  select l.collection_id into cid from public.kiln_loads l where l.id = new.load_id;
  if owner is null or owner is not distinct from new.problems_by then
    return new;
  end if;
  delete from public.notifications
  where user_id = owner and kind = 'problem' and load_id = new.load_id and project_id = new.project_id and read_at is null;
  insert into public.notifications (user_id, kind, actor_id, project_id, collection_id, load_id)
  values (owner, 'problem', new.problems_by, new.project_id, cid, new.load_id);
  return new;
end;
$$;
create trigger kiln_load_items_notify_problem after update on public.kiln_load_items
  for each row execute function public.notify_kiln_problem();

-- A new follower (once, even if they unfollow and follow again).
create or replace function public.notify_follow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.notifications n
                 where n.user_id = new.followee_id and n.kind = 'follow' and n.actor_id = new.follower_id) then
    insert into public.notifications (user_id, kind, actor_id) values (new.followee_id, 'follow', new.follower_id);
  end if;
  return new;
end;
$$;
create trigger follows_notify after insert on public.follows
  for each row execute function public.notify_follow();

-- Someone saved one of your pieces (once per person and piece result).
create or replace function public.notify_saved()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  pid uuid;
begin
  select p.owner_id, p.id into owner, pid
  from public.project_steps s join public.projects p on p.id = s.project_id where s.id = new.step_id;
  if owner is not null and owner <> new.owner_id
     and not exists (select 1 from public.notifications n
                     where n.user_id = owner and n.kind = 'saved' and n.actor_id = new.owner_id and n.step_id = new.step_id) then
    insert into public.notifications (user_id, kind, actor_id, project_id, step_id) values (owner, 'saved', new.owner_id, pid, new.step_id);
  end if;
  return new;
end;
$$;
create trigger saved_results_notify after insert on public.saved_results
  for each row execute function public.notify_saved();

-- A suggestion for a collection: its owner and editors.
create or replace function public.notify_suggestion()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, kind, actor_id, collection_id)
  select u, 'suggestion', new.suggested_by, new.collection_id
  from (
    select c.owner_id as u from public.collections c where c.id = new.collection_id
    union
    select e.user_id from public.collection_editors e where e.collection_id = new.collection_id
  ) people
  where u <> new.suggested_by;
  return new;
end;
$$;
create trigger collection_suggestions_notify after insert on public.collection_suggestions
  for each row execute function public.notify_suggestion();

revoke all on function public.notify_kiln_item() from public;
revoke all on function public.notify_kiln_fired() from public;
revoke all on function public.notify_kiln_problem() from public;
revoke all on function public.notify_follow() from public;
revoke all on function public.notify_saved() from public;
revoke all on function public.notify_suggestion() from public;
