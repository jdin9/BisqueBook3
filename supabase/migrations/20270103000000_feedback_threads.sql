-- Feedback becomes a conversation: the member and the Mudroom team reply
-- back and forth under the first message. Replying and marking it done are
-- separate; a member's reply moves it back to the admins' To do list.

create table public.feedback_messages (
  id uuid primary key default gen_random_uuid(),
  feedback_id uuid not null references public.feedback (id) on delete cascade,
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  -- From the Mudroom team (an admin), set by the database, not the sender.
  is_staff boolean not null default false,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index feedback_messages_thread_idx on public.feedback_messages (feedback_id, created_at);

alter table public.feedback_messages enable row level security;
create policy "The sender and admins read the conversation" on public.feedback_messages for select to authenticated
  using (
    (select public.is_admin())
    or exists (select 1 from public.feedback f where f.id = feedback_id and f.user_id = (select auth.uid()))
  );
create policy "The sender and admins reply" on public.feedback_messages for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and ((select public.is_admin())
         or exists (select 1 from public.feedback f where f.id = feedback_id and f.user_id = (select auth.uid())))
  );

create or replace function public.feedback_message_before()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.is_staff := public.is_admin();
  new.created_at := now();
  if not new.is_staff and (
    select count(*) from public.feedback_messages where author_id = new.author_id and created_at > now() - interval '1 day'
  ) >= 50 then
    raise exception 'feedback_limit' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger feedback_messages_before before insert on public.feedback_messages
  for each row execute function public.feedback_message_before();

-- The team replied: tell the member. The member replied: back to To do.
create or replace function public.feedback_message_after()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  f public.feedback;
begin
  select * into f from public.feedback where id = new.feedback_id;
  if new.is_staff then
    if f.user_id is not null and f.user_id is distinct from new.author_id then
      insert into public.notifications (user_id, kind, actor_id) values (f.user_id, 'feedback_reply', new.author_id);
    end if;
  else
    update public.feedback set status = 'open' where id = new.feedback_id and status <> 'open';
  end if;
  return new;
end;
$$;
revoke all on function public.feedback_message_after() from public;
create trigger feedback_messages_after after insert on public.feedback_messages
  for each row execute function public.feedback_message_after();

-- Replies written the old way (one reply per message) join the conversation.
-- (Triggers off meanwhile: these are the team's, and the members were already told.)
alter table public.feedback_messages disable trigger feedback_messages_before;
alter table public.feedback_messages disable trigger feedback_messages_after;
insert into public.feedback_messages (feedback_id, author_id, is_staff, body, created_at)
select id, replied_by, true, reply, coalesce(replied_at, now()) from public.feedback where reply is not null;
alter table public.feedback_messages enable trigger feedback_messages_before;
alter table public.feedback_messages enable trigger feedback_messages_after;

drop trigger if exists feedback_notify_reply on public.feedback;
drop function if exists public.notify_feedback_reply();
