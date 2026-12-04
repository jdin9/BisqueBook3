-- Fixes abbreviated or garbled names that came from supplier listings.
-- Only renames an item that still has its old name, so edits made in Admin are kept.

update public.glazes set name = 'Medium Pink' where code = '551' and name = 'Med. Pink' and brand_id = (select id from public.brands where lower(name) = lower('Spectrum'));
update public.glazes set name = 'Clear' where code = '700' and name = 'CLEAR (Transparent)' and brand_id = (select id from public.brands where lower(name) = lower('Spectrum'));
update public.glazes set name = 'Running Hot Chowder' where code = '1173' and name = 'Run’g Hot Chowder' and brand_id = (select id from public.brands where lower(name) = lower('Spectrum'));
update public.glazes set name = 'Creamy with Specks' where code = 'MBG030' and name = 'Creamy W/ Specks' and brand_id = (select id from public.brands where lower(name) = lower('Coyote'));
update public.clay_bodies set name = 'Sybil''s 5 w/ Speckles' where code = 'WC905' and name = 'Sybil''s 5 W/Speckles' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'Buff w/ Sand' where code = 'EM214' and name = 'Buff W/Sand' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'Whiteware w/ Grog' where code = 'EM347' and name = 'Whiteware W/Grog' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'B-Mix w/ Sand' where code = 'WC380' and name = 'B-Mix W/Sand' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'L.B. 6' where code = 'WC393' and name = 'L.B. 6 -6' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'HBCA Speckled' where code = 'WC427' and name = 'H B C A Spec. -10' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'Greystone Off-White' where code = 'WC423' and name = 'Greystone Off-Wht' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'LBW' where code = 'WC431' and name = 'L B W' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'Red B-Mix w/ Grog' where code = 'WC438' and name = 'Red B-Mix W/Grog' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'Soldate-30 Sand' where code = 'WC809' and name = 'SOLDATE-30 Sand' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'Danish White w/ Sand' where code = 'WC842' and name = 'Danish White W/Sand' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = '52 Buff w/ Sand' where code = 'WC850' and name = '52 Buff W/Sand' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'Soldate-60 Sand' where code = 'WC843' and name = 'SOLDATE-60 Sand' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
update public.clay_bodies set name = 'B-Mix w/ Speckles' where code = 'WC408' and name = 'B-Mix W/Speckles' and brand_id = (select id from public.brands where lower(name) = lower('Laguna'));
