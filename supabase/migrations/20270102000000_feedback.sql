-- Feedback and contact: ideas, settings people want, problems, questions and
-- "contact us", all in one place instead of a public email address. Members
-- see their own messages and the replies; admins see everything.

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('idea', 'problem', 'question', 'contact', 'other')),
  message text not null check (char_length(message) between 1 and 4000),
  -- Visitors who aren't signed in leave an email to be answered at.
  email text check (email is null or (char_length(email) <= 254 and email like '%_@_%')),
  page text check (char_length(page) <= 300),
  user_agent text check (char_length(user_agent) <= 400),
  status text not null default 'open' check (status in ('open', 'done')),
  reply text check (char_length(reply) <= 4000),
  replied_at timestamptz,
  replied_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index feedback_open_idx on public.feedback (created_at desc) where status = 'open';
create index feedback_user_idx on public.feedback (user_id, created_at desc);

alter table public.feedback enable row level security;
create policy "Anyone can send feedback" on public.feedback for insert to anon, authenticated
  with check (
    user_id is not distinct from (select auth.uid())
    and status = 'open' and reply is null and replied_at is null and replied_by is null
    and (user_id is not null or email is not null)
  );
create policy "People see their own feedback; admins see all" on public.feedback for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "Admins answer feedback" on public.feedback for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins delete feedback" on public.feedback for delete to authenticated
  using ((select public.is_admin()));

-- A member can send up to 20 messages a day.
create or replace function public.feedback_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null and (
    select count(*) from public.feedback where user_id = new.user_id and created_at > now() - interval '1 day'
  ) >= 20 then
    raise exception 'feedback_limit' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger feedback_limit before insert on public.feedback
  for each row execute function public.feedback_limit();

-- A reply: the member is told.
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'kiln_loaded', 'fired', 'problem', 'follow', 'saved', 'suggestion', 'tagged_mature', 'hidden', 'profile_held', 'feedback_reply'));

create or replace function public.notify_feedback_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is not null and new.reply is not null and new.reply is distinct from old.reply then
    insert into public.notifications (user_id, kind, actor_id) values (new.user_id, 'feedback_reply', new.replied_by);
  end if;
  return new;
end;
$$;
revoke all on function public.notify_feedback_reply() from public;
create trigger feedback_notify_reply after update of reply on public.feedback
  for each row execute function public.notify_feedback_reply();

-- The email of a member who sent feedback, for admins answering by email.
create or replace function public.feedback_sender_email(p_feedback uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(f.email, u.email)
  from public.feedback f left join auth.users u on u.id = f.user_id
  where f.id = p_feedback and public.is_admin();
$$;
revoke all on function public.feedback_sender_email(uuid) from public;
grant execute on function public.feedback_sender_email(uuid) to authenticated;
