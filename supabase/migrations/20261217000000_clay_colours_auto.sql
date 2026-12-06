-- Clay colours without tagging every clay by hand:
-- 1. A colour word in the clay's name tags that colour ("Red Sculpture" is
--    red, "Off-White" is cream, "Buff" is tan); "speck" adds speckled. Done
--    now for every untagged clay, and automatically for clays added later.
-- 2. For the rest, the first potter to log a glaze firing on the clay is
--    asked its colour. Their answer is kept only while the clay has none, so
--    the first answer stands; admins can change it under Admin → Clay colours.

create or replace function public.clay_colours_from_name(p_name text)
returns text[]
language sql
immutable
set search_path = ''
as $$
  select coalesce(array_agg(v.colour order by v.ord), '{}')
  from (select lower(coalesce(p_name, '')) as n) x
  cross join lateral (values
    ('white',     1, x.n ~ 'white' and x.n !~ 'off[- ]?white'),
    ('cream',     2, x.n ~ 'off[- ]?white|cream|ivory'),
    ('tan',       3, x.n ~ '\mbuff\M|\mtan\M'),
    ('brown',     4, x.n ~ 'brown'),
    ('red',       5, x.n ~ '\mred|terra ?cotta'),
    ('orange',    6, x.n ~ 'orange'),
    ('grey',      7, x.n ~ '\mgr[ae]y\M'),
    ('black',     8, x.n ~ 'black'),
    ('speckled',  9, x.n ~ 'speck'),
    ('yellow',   10, x.n ~ 'yellow'),
    ('green',    11, x.n ~ '\mgreen\M'),
    ('blue',     12, x.n ~ '\mblue\M|turquoise'),
    ('purple',   13, x.n ~ 'purple'),
    ('pink',     14, x.n ~ '\mpink\M|\mrose\M')
  ) as v(colour, ord, hit)
  where v.hit;
$$;

-- New clays (and renamed ones still without a colour) take their colour from the name.
create or replace function public.clay_colours_default()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if coalesce(cardinality(new.colours), 0) = 0 then
    new.colours := public.clay_colours_from_name(new.name);
  end if;
  return new;
end;
$$;

create trigger clay_bodies_colours_default before insert or update of name on public.clay_bodies
  for each row execute function public.clay_colours_default();

update public.clay_bodies set colours = public.clay_colours_from_name(name) where colours = '{}';

-- A potter sets the colour of a clay that has none, from one of their own
-- projects on it. Returns whether it was set (false if someone got there first).
create or replace function public.set_missing_clay_colours(p_clay uuid, p_colours text[])
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text[] := array(
    select c from unnest(array['white','cream','tan','brown','red','orange','grey','black','speckled',
                               'yellow','green','blue','purple','pink']) with ordinality as a(c, o)
    where c = any (coalesce(p_colours, '{}')) order by o);
  n int;
begin
  if not exists (select 1 from public.projects where owner_id = (select auth.uid()) and clay_body_id = p_clay) then
    raise exception 'Log a piece on this clay first' using errcode = '42501';
  end if;
  if cardinality(v) = 0 then return false; end if;
  update public.clay_bodies set colours = v where id = p_clay and colours = '{}';
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

revoke all on function public.set_missing_clay_colours(uuid, text[]) from public;
grant execute on function public.set_missing_clay_colours(uuid, text[]) to authenticated;
