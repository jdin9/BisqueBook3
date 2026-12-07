-- While the site is invite-only, a studio's join code (from its poster or QR
-- code) also lets someone create an account, so new studio members don't
-- need a second code. Codes compare ignoring case, spaces and dashes.

create or replace function public.invite_code_ok(candidate text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select invite_code is null
         or lower(trim(candidate)) = lower(invite_code)
       from public.site_settings),
    true)
  or exists (
    select 1
    from public.studio_invites i
    join public.collections c on c.id = i.collection_id and c.is_studio
    where i.code = upper(regexp_replace(coalesce(candidate, ''), '[^A-Za-z0-9]', '', 'g'))
  );
$$;

revoke all on function public.invite_code_ok(text) from public;
grant execute on function public.invite_code_ok(text) to anon, authenticated;
