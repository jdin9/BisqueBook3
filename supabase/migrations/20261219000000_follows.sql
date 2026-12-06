-- Following: members follow other potters and see their new pieces in a feed.
-- "Your studios" (members of the collections you've joined) needs no table.

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followee_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index follows_followee_idx on public.follows (followee_id, created_at desc);

alter table public.follows enable row level security;

-- Who follows whom is public, like most social sites.
create policy "Follows are public" on public.follows for select using (true);
create policy "Members follow" on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()));
create policy "Members unfollow" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

-- Up to 2,000 follows a member.
create or replace function public.follows_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.follows where follower_id = new.follower_id) >= 2000 then
    raise exception 'You can follow up to 2,000 potters' using errcode = '54000';
  end if;
  return new;
end;
$$;
create trigger follows_limit before insert on public.follows
  for each row execute function public.follows_limit();

-- Potters with the most shared pieces lately: suggestions of whom to follow.
create or replace function public.active_potters(p_days int default 90, p_limit int default 8)
returns table (owner_id uuid, pieces int)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.owner_id, count(*)::int
  from public.firing_results r
  where r.photo_url is not null and r.happened_on > current_date - least(greatest(p_days, 1), 365)
  group by r.owner_id
  order by 2 desc
  limit least(greatest(p_limit, 1), 50);
$$;
grant execute on function public.active_potters(int, int) to anon, authenticated;
