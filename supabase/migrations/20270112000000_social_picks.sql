-- Admin → Socials: pieces to share on 4 Pottery's social media.
-- social_picks remembers what admins did with a piece: shared it, or rejected
-- it (not good enough). Either way it stops being suggested.
-- social_suggestions lists the rest: public pieces with a photo, from members
-- who allowed their photos to be used (photos_for_ads), not 18+ tagged or
-- hidden, never from members under 18 or deleted accounts. Glaze fired pieces
-- come first, then the newest photos.

create table if not exists public.social_picks (
  project_id uuid primary key references public.projects (id) on delete cascade,
  status text not null check (status in ('shared', 'rejected')),
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz not null default now()
);

alter table public.social_picks enable row level security;

drop policy if exists "Admins see social picks" on public.social_picks;
create policy "Admins see social picks" on public.social_picks
  for select to authenticated using ((select public.is_admin()));
drop policy if exists "Admins make social picks" on public.social_picks;
create policy "Admins make social picks" on public.social_picks
  for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "Admins change social picks" on public.social_picks;
create policy "Admins change social picks" on public.social_picks
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "Admins undo social picks" on public.social_picks;
create policy "Admins undo social picks" on public.social_picks
  for delete to authenticated using ((select public.is_admin()));

create or replace function public.social_suggestions(p_limit int default 24, p_offset int default 0)
returns table (project_id uuid, fired boolean, last_photo_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id,
         exists (
           select 1 from public.project_steps e join public.firings ef on ef.id = e.firing_id
           where e.project_id = p.id and e.kind = 'firing' and ef.firing_type = 'glaze'
         ) as fired,
         max(ph.created_at) as last_photo_at
  from public.projects p
  join public.profiles o on o.id = p.owner_id
  join public.step_photos ph on ph.project_id = p.id
  where public.is_admin()
    and o.photos_for_ads
    and o.deleted_at is null
    and p.visibility = 'public'
    and p.hidden_at is null
    and not p.mature
    and not exists (
      select 1 from public.member_ages a
      where a.user_id = o.id and a.birth_date > current_date - interval '18 years'
    )
    and not exists (select 1 from public.social_picks s where s.project_id = p.id)
  group by p.id
  order by 2 desc, 3 desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

revoke all on function public.social_suggestions(int, int) from public, anon;
grant execute on function public.social_suggestions(int, int) to authenticated;
