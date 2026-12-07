-- Wish lists: glazes a member wants to try ("♡ Want to try" on a glaze page).
-- Shown on their profile for anyone to see. Admins see the most wanted
-- glazes (for stock and giveaways). Only catalogue glazes, not personal recipes.

create table public.glaze_wishes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  glaze_id uuid not null references public.glazes (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, glaze_id)
);
create index glaze_wishes_glaze_idx on public.glaze_wishes (glaze_id);

alter table public.glaze_wishes enable row level security;

create policy "Wish lists are public" on public.glaze_wishes for select using (true);
create policy "Members add to their own wish list" on public.glaze_wishes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.glazes g where g.id = glaze_id and g.recipe_owner is null and g.status <> 'rejected')
  );
create policy "Members remove from their own wish list" on public.glaze_wishes for delete to authenticated
  using (user_id = (select auth.uid()));

-- The most wanted glazes, with how many members want each (Admin → Most wanted).
create or replace function public.most_wanted_glazes(p_limit int default 50)
returns table (glaze_id uuid, wants int, latest timestamptz)
language sql
stable
set search_path = ''
as $$
  select w.glaze_id, count(*)::int, max(w.created_at)
  from public.glaze_wishes w
  join public.profiles p on p.id = w.user_id and p.deleted_at is null
  group by w.glaze_id
  order by count(*) desc, max(w.created_at) desc
  limit greatest(1, least(p_limit, 200));
$$;
grant execute on function public.most_wanted_glazes(int) to authenticated;

-- Deleting an account but keeping its posts ("Former member") clears its wish list.
create or replace function public.forget_wishes_on_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.glaze_wishes where user_id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.forget_wishes_on_delete() from public;
create trigger profiles_forget_wishes after update of deleted_at on public.profiles
  for each row execute function public.forget_wishes_on_delete();
