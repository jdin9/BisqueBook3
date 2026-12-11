-- One login across 4 Pottery's sites (The Mudroom, The Garage, ...).
--
-- Each site keeps its own sign-in cookie (never shared with the Shopify store
-- on 4pottery.ca). To sign someone in, another site sends them to The
-- Mudroom's /auth/handoff with a random "state" it remembers. If they're
-- signed in here, The Mudroom makes a one-time code and sends them back. The
-- other site's server swaps the code (with its state) for who they are,
-- using its secret key. A code works once, for 2 minutes.
--
-- Only hashes are stored. Nobody can read the table through the API.

create table if not exists public.login_handoffs (
  code_hash text primary key,
  state_hash text not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  app text not null check (app in ('garage')),
  created_at timestamptz not null default now(),
  used_at timestamptz
);

alter table public.login_handoffs enable row level security;
-- No policies: only the functions below (and the secret key) can use it.

create or replace function public.create_login_handoff(p_app text, p_state text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  code text;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if p_app is distinct from 'garage' then
    raise exception 'Unknown site' using errcode = '22023';
  end if;
  if p_state is null or char_length(p_state) not between 32 and 200 then
    raise exception 'Bad request' using errcode = '22023';
  end if;
  delete from public.login_handoffs where created_at < now() - interval '10 minutes';
  code := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.login_handoffs (code_hash, state_hash, user_id, app)
  values (encode(sha256(convert_to(code, 'utf8')), 'hex'),
          encode(sha256(convert_to(p_state, 'utf8')), 'hex'),
          (select auth.uid()), p_app);
  return code;
end;
$$;

revoke all on function public.create_login_handoff(text, text) from public, anon;
grant execute on function public.create_login_handoff(text, text) to authenticated;

-- Called by the other site's server with its secret key. Returns the user,
-- or null if the code is wrong, used, too old or for another state or site.
create or replace function public.redeem_login_handoff(p_app text, p_code text, p_state text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
begin
  update public.login_handoffs h
  set used_at = now()
  where h.code_hash = encode(sha256(convert_to(coalesce(p_code, ''), 'utf8')), 'hex')
    and h.state_hash = encode(sha256(convert_to(coalesce(p_state, ''), 'utf8')), 'hex')
    and h.app = p_app
    and h.used_at is null
    and h.created_at > now() - interval '2 minutes'
  returning h.user_id into uid;
  return uid;
end;
$$;

revoke all on function public.redeem_login_handoff(text, text, text) from public, anon, authenticated;
grant execute on function public.redeem_login_handoff(text, text, text) to service_role;
