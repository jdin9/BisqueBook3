-- Social media handles were dropped: 4 Pottery tags members by their
-- Mudroom username instead. Removes what 20270107000000_social_handles.sql
-- added (that file was taken out). Safe to run whether or not it was run.

drop trigger if exists profiles_forget_socials on public.profiles;
drop function if exists public.forget_socials_on_delete();
drop table if exists public.member_socials;
drop function if exists public.is_adult_member(uuid);
