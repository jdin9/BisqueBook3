-- Manual kilns: on/off switches or dials, and a dial's settings.
--
-- switch_kind: 'on_off' (each switch is just on or off) or 'dial' (each dial
-- has settings, like Low / Medium / High or 1 to 10). Null for kilns set up
-- before this, which keep offering Off / Low / Medium / High.
-- dial_settings: a dial's settings from lowest to highest, without "Off"
-- (always offered).

alter table public.studio_kilns
  add column if not exists switch_kind text check (switch_kind in ('on_off', 'dial')),
  add column if not exists dial_settings text[] not null default '{}'
    check (cardinality(dial_settings) <= 12);
