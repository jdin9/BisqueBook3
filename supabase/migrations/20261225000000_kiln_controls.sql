-- A kiln can have several controls at once (e.g. manual switches and a kiln
-- sitter, plus a backup timer), so "controlled by" becomes a list.

alter table public.studio_kilns
  add column controls text[] not null default '{}'
    check (controls <@ array['switches', 'sitter', 'timer', 'controller', 'other']);

update public.studio_kilns set controls = case controller
  when 'manual' then array['switches']
  when 'kiln_sitter' then array['sitter']
  when 'digital' then array['controller']
  else array['other']
end;

alter table public.studio_kilns drop column controller;
