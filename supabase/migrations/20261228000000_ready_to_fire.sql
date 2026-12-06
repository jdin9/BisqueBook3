-- Potters mark a piece "ready to fire"; it goes to the top of the list when
-- the studio loads the kiln. The mark clears itself once the piece is fired
-- (any firing step added to it, from a kiln load or logged by the potter).

alter table public.projects add column ready_to_fire_at timestamptz;

create or replace function public.clear_ready_to_fire()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind = 'firing' then
    update public.projects set ready_to_fire_at = null
    where id = new.project_id and ready_to_fire_at is not null;
  end if;
  return new;
end;
$$;

revoke all on function public.clear_ready_to_fire() from public;

create trigger project_steps_clear_ready_to_fire after insert on public.project_steps
  for each row execute function public.clear_ready_to_fire();
