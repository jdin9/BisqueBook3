-- "Ready to fire" says which studio: someone in more than one studio picks
-- the studio that's firing the piece, and only that studio sees it at the top
-- of its list. (Pieces marked before this have no studio and show for all.)

alter table public.projects
  add column ready_to_fire_studio uuid references public.collections (id) on delete set null;

create or replace function public.clear_ready_to_fire()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'firing' then
    update public.projects set ready_to_fire_at = null, ready_to_fire_studio = null
    where id = new.project_id and (ready_to_fire_at is not null or ready_to_fire_studio is not null);
  end if;
  return new;
end;
$$;
