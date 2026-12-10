-- One-off import: Jordi's historic kiln firings (May 2025 to Feb 2026).
--
-- Not a migration: run it once in the Supabase SQL Editor of The Mudroom.
-- It adds 33 fired kiln loads with their firing logs (267 entries) to
-- the studio kilns named Evenheat and Paragon (in a studio an admin owns), and
-- notes the element and wiring repairs on each kiln. It also sets up how each
-- kiln's switches work, if that hasn't been done: four on/off switches on the
-- Evenheat, one Low / Medium / High dial on the Paragon.
--
-- Run 20270114000000_kiln_switch_kinds.sql first.
--
-- Safe to run again: a firing is skipped when its kiln already has a fired
-- load of the same kind on the same day, and a repair already in the kiln's
-- notes isn't added twice.

drop table if exists hist_firings, hist_events, hist_repairs;

create temp table hist_firings (fid int, kiln text, firing_type text, cone text, fired_on date);
insert into hist_firings values
  (1, 'Evenheat', 'bisque', '04', '2025-05-03'),
  (2, 'Evenheat', 'glaze', '6', '2025-05-27'),
  (3, 'Evenheat', 'bisque', '04', '2025-05-28'),
  (4, 'Evenheat', 'bisque', '04', '2025-06-08'),
  (5, 'Evenheat', 'glaze', '6', '2025-06-11'),
  (6, 'Evenheat', 'glaze', '6', '2025-06-21'),
  (7, 'Evenheat', 'bisque', '04', '2025-08-07'),
  (8, 'Evenheat', 'glaze', '6', '2025-08-15'),
  (9, 'Evenheat', 'glaze', '6', '2025-08-21'),
  (10, 'Evenheat', 'glaze', '6', '2025-09-04'),
  (11, 'Evenheat', 'bisque', '04', '2025-10-05'),
  (12, 'Evenheat', 'glaze', '6', '2025-10-10'),
  (13, 'Evenheat', 'glaze', '6', '2025-10-12'),
  (14, 'Evenheat', 'bisque', '04', '2025-10-21'),
  (15, 'Evenheat', 'glaze', '6', '2025-10-22'),
  (16, 'Evenheat', 'glaze', '6', '2025-10-24'),
  (17, 'Evenheat', 'glaze', '6', '2025-10-30'),
  (18, 'Paragon', 'bisque', '04', '2025-11-07'),
  (19, 'Evenheat', 'glaze', '6', '2025-11-25'),
  (20, 'Evenheat', 'glaze', '6', '2025-12-02'),
  (21, 'Evenheat', 'bisque', '04', '2025-12-07'),
  (22, 'Paragon', 'glaze', '6', '2025-12-08'),
  (23, 'Evenheat', 'glaze', '6', '2025-12-09'),
  (24, 'Evenheat', 'glaze', '6', '2025-12-17'),
  (25, 'Paragon', 'bisque', '04', '2025-12-19'),
  (26, 'Paragon', 'glaze', '6', '2025-12-23'),
  (27, 'Evenheat', 'glaze', '6', '2025-12-26'),
  (28, 'Evenheat', 'glaze', '6', '2025-12-30'),
  (29, 'Evenheat', 'glaze', '6', '2026-01-02'),
  (30, 'Evenheat', 'glaze', '6', '2026-01-18'),
  (31, 'Evenheat', 'glaze', '6', '2026-01-19'),
  (32, 'Evenheat', 'bisque', '04', '2026-02-16'),
  (33, 'Evenheat', 'glaze', '6', '2026-02-19');

create temp table hist_events (fid int, seq int, at timestamptz, kind text, temperature numeric,
  temperature_unit text, switch_name text, switch_setting text, note text, time_unknown boolean);
insert into hist_events values
  (1, 1, '2025-05-03T10:43:00-04:00', 'start', null, null, null, null, null, false),
  (1, 2, '2025-05-03T10:43:00-04:00', 'switch', null, null, 'Switch 1', 'On', 'lid open', false),
  (1, 3, '2025-05-03T11:43:00-04:00', 'vent', null, null, null, null, 'Closed lid', false),
  (1, 4, '2025-05-03T12:46:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (1, 5, '2025-05-03T13:46:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (1, 6, '2025-05-03T14:46:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (1, 7, '2025-05-03T16:41:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (2, 1, '2025-05-27T07:48:00-04:00', 'start', null, null, null, null, null, false),
  (2, 2, '2025-05-27T07:48:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (2, 3, '2025-05-27T08:48:00-04:00', 'vent', null, null, null, null, 'Peep holes opened; fog on glasses', false),
  (2, 4, '2025-05-27T09:40:00-04:00', 'vent', null, null, null, null, 'Peep holes closed; no fog on glasses', false),
  (2, 5, '2025-05-27T09:52:00-04:00', 'note', null, null, null, null, 'fog on glasses', false),
  (2, 6, '2025-05-27T10:25:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (2, 7, '2025-05-27T11:45:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (2, 8, '2025-05-27T12:45:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (2, 9, '2025-05-27T16:04:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (3, 1, '2025-05-28T08:28:00-04:00', 'start', null, null, null, null, null, false),
  (3, 2, '2025-05-28T08:28:00-04:00', 'switch', null, null, 'Switch 2', 'On', 'gap at top for venting', false),
  (3, 3, '2025-05-28T09:07:00-04:00', 'note', null, null, null, null, 'Manually off - something blew up: dad''s thinker blew up - my fault - should have dried two more weeks', false),
  (3, 4, '2025-05-28T09:23:00-04:00', 'switch', null, null, 'Switch 2', 'On', 'gap at top for venting', false),
  (3, 5, '2025-05-28T10:00:00-04:00', 'vent', null, null, null, null, 'Closed lid', false),
  (3, 6, '2025-05-28T10:23:00-04:00', 'switch', null, null, 'Switch 4', 'On', 'no fog', false),
  (3, 7, '2025-05-28T11:23:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (3, 8, '2025-05-28T12:24:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (3, 9, '2025-05-28T14:38:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (4, 1, '2025-06-08T14:46:00-04:00', 'start', null, null, null, null, null, false),
  (4, 2, '2025-06-08T14:46:00-04:00', 'switch', null, null, 'Switch 1', 'On', 'lid propped open', false),
  (4, 3, '2025-06-08T15:40:00-04:00', 'switch', null, null, 'Switch 2', 'On', 'no heat at all - suspect top element dead', false),
  (4, 4, '2025-06-08T16:39:00-04:00', 'switch', null, null, 'Switch 3', 'On', 'closed lid', false),
  (4, 5, '2025-06-08T17:52:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (5, 1, '2025-06-11T07:09:00-04:00', 'start', null, null, null, null, null, false),
  (5, 2, '2025-06-11T07:09:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (5, 3, '2025-06-11T07:45:00-04:00', 'vent', null, null, null, null, 'Closed lid', false),
  (5, 4, '2025-06-11T09:00:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (5, 5, '2025-06-11T09:45:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (5, 6, '2025-06-11T10:30:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (5, 7, '2025-06-11T14:22:00-04:00', 'switch', null, null, 'Switch 4', 'Off', '(sitter dropped, manually keeping on for hold)', false),
  (5, 8, '2025-06-11T15:22:00-04:00', 'switch', null, null, 'Switch 3', 'Off', null, false),
  (5, 9, '2025-06-11T15:52:00-04:00', 'switch', null, null, 'Switch 2', 'Off', null, false),
  (5, 10, '2025-06-11T16:45:00-04:00', 'switch', null, null, 'Switch 1', 'Off', 'kiln fully off manually', false),
  (5, 11, '2025-06-11T16:45:00-04:00', 'shutoff', null, null, null, null, 'Kiln fully off manually', false),
  (6, 1, '2025-06-21T10:56:00-04:00', 'start', null, null, null, null, null, false),
  (6, 2, '2025-06-21T10:56:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (6, 3, '2025-06-21T11:45:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (6, 4, '2025-06-21T12:45:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (6, 5, '2025-06-21T14:07:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (6, 6, '2025-06-21T18:45:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (7, 1, '2025-08-07T10:19:00-04:00', 'start', null, null, null, null, null, false),
  (7, 2, '2025-08-07T10:19:00-04:00', 'switch', null, null, 'Switch 4', 'On', 'closed lid', false),
  (7, 3, '2025-08-07T11:19:00-04:00', 'vent', null, null, null, null, 'Lid closed', false),
  (7, 4, '2025-08-07T12:19:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (7, 5, '2025-08-07T13:19:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (7, 6, '2025-08-07T14:19:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (7, 7, '2025-08-07T17:00:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (8, 1, '2025-08-15T11:05:00-04:00', 'start', null, null, null, null, null, false),
  (8, 2, '2025-08-15T11:05:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (8, 3, '2025-08-15T12:00:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (8, 4, '2025-08-15T12:45:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (8, 5, '2025-08-15T13:30:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (8, 6, '2025-08-15T18:23:00-04:00', 'switch', null, null, 'Switch 1', 'Off', '(sitter dropped, manually keeping on for hold)', false),
  (8, 7, '2025-08-15T19:10:00-04:00', 'switch', null, null, 'Switch 3', 'Off', null, false),
  (9, 1, '2025-08-21T08:43:00-04:00', 'start', null, null, null, null, null, false),
  (9, 2, '2025-08-21T08:43:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (9, 3, '2025-08-21T09:43:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (9, 4, '2025-08-21T10:40:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (9, 5, '2025-08-21T11:40:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (9, 6, '2025-08-21T16:07:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (10, 1, '2025-09-04T08:54:00-04:00', 'start', null, null, null, null, null, false),
  (10, 2, '2025-09-04T08:54:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (10, 3, '2025-09-04T09:47:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (10, 4, '2025-09-04T10:33:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (10, 5, '2025-09-04T11:18:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (10, 6, '2025-09-04T16:08:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (11, 1, '2025-10-05T15:15:00-04:00', 'start', null, null, null, null, null, false),
  (11, 2, '2025-10-05T15:15:00-04:00', 'switch', null, null, 'Switch 4', 'On', 'lid open', false),
  (11, 3, '2025-10-05T16:15:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (11, 4, '2025-10-05T16:45:00-04:00', 'vent', null, null, null, null, 'Lid closed; no fog', false),
  (11, 5, '2025-10-05T17:15:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (11, 6, '2025-10-05T18:15:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (11, 7, '2025-10-05T23:00:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (12, 1, '2025-10-10T08:22:00-04:00', 'start', null, null, null, null, null, false),
  (12, 2, '2025-10-10T08:22:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (12, 3, '2025-10-10T09:20:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (12, 4, '2025-10-10T10:20:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (12, 5, '2025-10-10T11:20:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (12, 6, '2025-10-10T16:20:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (13, 1, '2025-10-12T11:35:00-04:00', 'start', null, null, null, null, null, false),
  (13, 2, '2025-10-12T11:35:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (13, 3, '2025-10-12T12:20:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (13, 4, '2025-10-12T13:07:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (13, 5, '2025-10-12T18:30:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (14, 1, '2025-10-21T08:20:00-04:00', 'start', null, null, null, null, null, false),
  (14, 2, '2025-10-21T08:20:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (14, 3, '2025-10-21T09:20:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (14, 4, '2025-10-21T10:05:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (14, 5, '2025-10-21T11:00:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (14, 6, '2025-10-21T14:00:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (15, 1, '2025-10-22T08:20:00-04:00', 'start', null, null, null, null, null, false),
  (15, 2, '2025-10-22T08:20:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (15, 3, '2025-10-22T09:05:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (15, 4, '2025-10-22T09:50:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (15, 5, '2025-10-22T10:35:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (15, 6, '2025-10-22T14:45:00-04:00', 'note', null, null, null, null, 'no drop yet', false),
  (15, 7, '2025-10-22T18:40:00-04:00', 'note', null, null, null, null, 'no drop yet', false),
  (15, 8, '2025-10-22T22:00:00-04:00', 'shutoff', null, null, null, null, 'Pushed the cone holder and it dropped; probably reached temp a while ago but was stuck', false),
  (16, 1, '2025-10-24T08:30:00-04:00', 'start', null, null, null, null, null, false),
  (16, 2, '2025-10-24T08:30:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (16, 3, '2025-10-24T09:15:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (16, 4, '2025-10-24T10:00:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (16, 5, '2025-10-24T10:45:00-04:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (16, 6, '2025-10-24T16:05:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed)', false),
  (17, 1, '2025-10-30T08:40:00-04:00', 'start', null, null, null, null, null, false),
  (17, 2, '2025-10-30T08:40:00-04:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (17, 3, '2025-10-30T10:20:00-04:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (17, 4, '2025-10-30T10:55:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (17, 5, '2025-10-30T11:40:00-04:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (17, 6, '2025-10-30T17:00:00-04:00', 'shutoff', null, null, null, null, 'Dropped (witnessed); turned off when moved - may have over fired', false),
  (18, 1, '2025-11-07T08:30:00-05:00', 'start', null, null, null, null, null, false),
  (18, 2, '2025-11-07T08:30:00-05:00', 'switch', null, null, null, 'Low', 'lid open', false),
  (18, 3, '2025-11-07T09:35:00-05:00', 'vent', null, null, null, null, 'Lid closed', false),
  (18, 4, '2025-11-07T10:41:00-05:00', 'switch', null, null, null, 'Medium', null, false),
  (18, 5, '2025-11-07T11:30:00-05:00', 'switch', null, null, null, 'High', null, false),
  (18, 6, '2025-11-07T12:00:00-05:00', 'temperature', 1126, 'fahrenheit', null, null, null, false),
  (18, 7, '2025-11-07T12:35:00-05:00', 'temperature', 1335, 'fahrenheit', null, null, null, false),
  (18, 8, '2025-11-07T12:56:00-05:00', 'temperature', 1417, 'fahrenheit', null, null, null, false),
  (18, 9, '2025-11-07T13:10:00-05:00', 'temperature', 1448, 'fahrenheit', null, null, null, false),
  (18, 10, '2025-11-07T13:32:00-05:00', 'temperature', 1524, 'fahrenheit', null, null, null, false),
  (18, 11, '2025-11-07T14:05:00-05:00', 'temperature', 1590, 'fahrenheit', null, null, null, false),
  (18, 12, '2025-11-07T14:38:00-05:00', 'temperature', 1636, 'fahrenheit', null, null, null, false),
  (18, 13, '2025-11-07T14:56:00-05:00', 'temperature', 1656, 'fahrenheit', null, null, null, false),
  (18, 14, '2025-11-07T16:05:00-05:00', 'temperature', 1700, 'fahrenheit', null, null, null, false),
  (18, 15, '2025-11-07T16:45:00-05:00', 'temperature', 1709, 'fahrenheit', null, null, null, false),
  (18, 16, '2025-11-07T17:30:00-05:00', 'temperature', 1718, 'fahrenheit', null, null, null, false),
  (18, 17, '2025-11-07T18:00:00-05:00', 'temperature', 1725, 'fahrenheit', null, null, null, false),
  (18, 18, '2025-11-07T18:30:00-05:00', 'temperature', 1729, 'fahrenheit', null, null, null, false),
  (18, 19, '2025-11-07T18:40:00-05:00', 'shutoff', 1727, 'fahrenheit', null, null, 'Dropped (witnessed)', false),
  (19, 1, '2025-11-25T08:00:00-05:00', 'start', null, null, null, null, null, false),
  (19, 2, '2025-11-25T08:00:00-05:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (19, 3, '2025-11-25T09:00:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (19, 4, '2025-11-25T09:45:00-05:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (19, 5, '2025-11-25T10:30:00-05:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (19, 6, '2025-11-25T16:25:00-05:00', 'temperature', 2060, 'fahrenheit', null, null, 'wiggled and dropped', false),
  (19, 7, '2025-11-25T17:01:00-05:00', 'temperature', 2106, 'fahrenheit', null, null, null, false),
  (20, 1, '2025-12-02T06:40:00-05:00', 'start', null, null, null, null, null, false),
  (20, 2, '2025-12-02T06:40:00-05:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (20, 3, '2025-12-02T07:40:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (20, 4, '2025-12-02T08:25:00-05:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (20, 5, '2025-12-02T08:28:00-05:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (20, 6, '2025-12-02T09:45:00-05:00', 'temperature', 1118, 'fahrenheit', null, null, null, false),
  (20, 7, '2025-12-02T15:45:00-05:00', 'temperature', 2024, 'fahrenheit', null, null, null, false),
  (20, 8, '2025-12-02T15:45:00-05:00', 'shutoff', null, null, null, null, 'must have dropped between 3 and now', true),
  (21, 1, '2025-12-07T16:20:00-05:00', 'start', null, null, null, null, null, false),
  (21, 2, '2025-12-07T16:20:00-05:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (21, 3, '2025-12-07T17:05:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (21, 4, '2025-12-07T17:51:00-05:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (21, 5, '2025-12-07T18:35:00-05:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (21, 6, '2025-12-07T21:00:00-05:00', 'temperature', 1476, 'fahrenheit', null, null, null, false),
  (21, 7, '2025-12-07T21:45:00-05:00', 'temperature', 1708, 'fahrenheit', null, null, null, false),
  (21, 8, '2025-12-07T22:45:00-05:00', 'temperature', 1881, 'fahrenheit', null, null, null, false),
  (21, 9, '2025-12-07T23:20:00-05:00', 'shutoff', 1660, 'fahrenheit', null, null, 'Dropped (witnessed)', false),
  (22, 1, '2025-12-08T09:00:00-05:00', 'start', null, null, null, null, null, false),
  (22, 2, '2025-12-08T09:00:00-05:00', 'switch', null, null, null, 'Low', null, false),
  (22, 3, '2025-12-08T10:06:00-05:00', 'switch', 641, 'fahrenheit', null, 'Medium', null, false),
  (22, 4, '2025-12-08T10:52:00-05:00', 'switch', 1191, 'fahrenheit', null, 'High', null, false),
  (22, 5, '2025-12-08T11:30:00-05:00', 'temperature', 1574, 'fahrenheit', null, null, null, false),
  (22, 6, '2025-12-08T12:20:00-05:00', 'temperature', 1820, 'fahrenheit', null, null, null, false),
  (22, 7, '2025-12-08T14:15:00-05:00', 'temperature', 2042, 'fahrenheit', null, null, null, false),
  (22, 8, '2025-12-08T15:30:00-05:00', 'temperature', 2078, 'fahrenheit', null, null, null, false),
  (22, 9, '2025-12-08T16:10:00-05:00', 'temperature', 2083, 'fahrenheit', null, null, null, false),
  (22, 10, '2025-12-08T17:15:00-05:00', 'temperature', 2085, 'fahrenheit', null, null, null, false),
  (23, 1, '2025-12-09T08:42:00-05:00', 'start', null, null, null, null, null, false),
  (23, 2, '2025-12-09T08:42:00-05:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (23, 3, '2025-12-09T09:30:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (23, 4, '2025-12-09T10:20:00-05:00', 'switch', 524, 'fahrenheit', 'Switch 2', 'On', null, false),
  (23, 5, '2025-12-09T11:05:00-05:00', 'switch', 888, 'fahrenheit', 'Switch 3', 'On', null, false),
  (23, 6, '2025-12-09T14:32:00-05:00', 'temperature', 1886, 'fahrenheit', null, null, null, false),
  (23, 7, '2025-12-09T15:30:00-05:00', 'temperature', 2015, 'fahrenheit', null, null, null, false),
  (23, 8, '2025-12-09T16:51:00-05:00', 'temperature', 1766, 'fahrenheit', null, null, null, false),
  (23, 9, '2025-12-09T16:51:00-05:00', 'shutoff', null, null, null, null, 'dropped', true),
  (24, 1, '2025-12-17T08:40:00-05:00', 'start', null, null, null, null, null, false),
  (24, 2, '2025-12-17T08:40:00-05:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (24, 3, '2025-12-17T09:35:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (24, 4, '2025-12-17T10:15:00-05:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (24, 5, '2025-12-17T11:04:00-05:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (24, 6, '2025-12-17T12:30:00-05:00', 'temperature', 1444, 'fahrenheit', null, null, null, false),
  (24, 7, '2025-12-17T15:15:00-05:00', 'temperature', 1999, 'fahrenheit', null, null, null, false),
  (24, 8, '2025-12-17T16:41:00-05:00', 'temperature', 2110, 'fahrenheit', null, null, null, false),
  (24, 9, '2025-12-17T16:50:00-05:00', 'temperature', 2117, 'fahrenheit', null, null, null, false),
  (24, 10, '2025-12-17T16:50:00-05:00', 'shutoff', null, null, null, null, 'dropped', false),
  (25, 1, '2025-12-19T13:55:00-05:00', 'start', null, null, null, null, null, false),
  (25, 2, '2025-12-19T13:55:00-05:00', 'switch', null, null, null, 'Low', null, false),
  (25, 3, '2025-12-19T14:42:00-05:00', 'switch', null, null, null, 'Medium', null, false),
  (25, 4, '2025-12-19T15:26:00-05:00', 'switch', null, null, null, 'High', null, false),
  (25, 5, '2025-12-19T17:41:00-05:00', 'temperature', 1634, 'fahrenheit', null, null, null, false),
  (25, 6, '2025-12-19T17:41:00-05:00', 'shutoff', null, null, null, null, 'dropped on its own at some point, not usre when but here''s the cooled down temp at this time', true),
  (26, 1, '2025-12-23T09:36:00-05:00', 'start', null, null, null, null, null, false),
  (26, 2, '2025-12-23T09:36:00-05:00', 'switch', null, null, null, 'Low', null, false),
  (26, 3, '2025-12-23T10:20:00-05:00', 'switch', null, null, null, 'Medium', null, false),
  (26, 4, '2025-12-23T12:00:00-05:00', 'temperature', 1638, 'fahrenheit', null, null, null, false),
  (26, 5, '2025-12-23T12:35:00-05:00', 'temperature', 1791, 'fahrenheit', null, null, null, false),
  (26, 6, '2025-12-23T14:05:00-05:00', 'temperature', 2012, 'fahrenheit', null, null, null, false),
  (26, 7, '2025-12-23T17:15:00-05:00', 'temperature', 2120, 'fahrenheit', null, null, null, false),
  (26, 8, '2025-12-23T17:15:00-05:00', 'shutoff', null, null, null, null, 'turned off', false),
  (27, 1, '2025-12-26T10:30:00-05:00', 'start', null, null, null, null, null, false),
  (27, 2, '2025-12-26T10:30:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (27, 3, '2025-12-26T11:15:00-05:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (27, 4, '2025-12-26T12:00:00-05:00', 'switch', 458, 'fahrenheit', 'Switch 2', 'On', null, false),
  (27, 5, '2025-12-26T12:45:00-05:00', 'switch', 766, 'fahrenheit', 'Switch 3', 'On', null, false),
  (27, 6, '2025-12-26T14:08:00-05:00', 'temperature', 1427, 'fahrenheit', null, null, null, false),
  (27, 7, '2025-12-26T15:35:00-05:00', 'temperature', 1802, 'fahrenheit', null, null, null, false),
  (27, 8, '2025-12-26T16:38:00-05:00', 'temperature', 1956, 'fahrenheit', null, null, null, false),
  (27, 9, '2025-12-26T17:37:00-05:00', 'temperature', 2054, 'fahrenheit', null, null, null, false),
  (27, 10, '2025-12-26T18:58:00-05:00', 'temperature', 1904, 'fahrenheit', null, null, null, false),
  (27, 11, '2025-12-26T18:58:00-05:00', 'shutoff', null, null, null, null, 'dropped on its own at some point, not usre when but here''s the cooled down temp at this time', true),
  (28, 1, '2025-12-30T08:15:00-05:00', 'start', null, null, null, null, null, false),
  (28, 2, '2025-12-30T08:15:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (28, 3, '2025-12-30T09:00:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (28, 4, '2025-12-30T09:45:00-05:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (28, 5, '2025-12-30T10:30:00-05:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (28, 6, '2025-12-30T11:40:00-05:00', 'temperature', 1390, 'fahrenheit', null, null, null, false),
  (28, 7, '2025-12-30T14:34:00-05:00', 'temperature', 1824, 'fahrenheit', null, null, null, false),
  (28, 8, '2025-12-30T16:43:00-05:00', 'temperature', 1885, 'fahrenheit', null, null, null, false),
  (28, 9, '2025-12-30T17:30:00-05:00', 'temperature', 1890, 'fahrenheit', null, null, null, false),
  (28, 10, '2025-12-30T17:30:00-05:00', 'shutoff', null, null, null, null, 'turned off manually', false),
  (29, 1, '2026-01-02T16:30:00-05:00', 'start', null, null, null, null, null, false),
  (29, 2, '2026-01-02T16:30:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (29, 3, '2026-01-02T17:15:00-05:00', 'switch', 61, 'fahrenheit', 'Switch 2', 'On', null, false),
  (29, 4, '2026-01-02T18:00:00-05:00', 'switch', 246, 'fahrenheit', 'Switch 3', 'On', null, false),
  (29, 5, '2026-01-02T18:45:00-05:00', 'switch', 667, 'fahrenheit', 'Switch 4', 'On', null, false),
  (29, 6, '2026-01-02T19:40:00-05:00', 'temperature', 1225, 'fahrenheit', null, null, null, false),
  (29, 7, '2026-01-02T21:29:00-05:00', 'temperature', 1791, 'fahrenheit', null, null, null, false),
  (29, 8, '2026-01-02T23:18:00-05:00', 'temperature', 2028, 'fahrenheit', null, null, null, false),
  (29, 9, '2026-01-02T23:43:00-05:00', 'temperature', 2059, 'fahrenheit', null, null, null, false),
  (29, 10, '2026-01-03T00:12:00-05:00', 'temperature', 2089, 'fahrenheit', null, null, null, false),
  (29, 11, '2026-01-03T00:40:00-05:00', 'shutoff', null, null, null, null, 'Dropped, not seen (time assumed)', true),
  (30, 1, '2026-01-18T07:25:00-05:00', 'start', null, null, null, null, null, false),
  (30, 2, '2026-01-18T07:25:00-05:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (30, 3, '2026-01-18T08:15:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (30, 4, '2026-01-18T09:00:00-05:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (30, 5, '2026-01-18T09:45:00-05:00', 'switch', 848, 'fahrenheit', 'Switch 3', 'On', null, false),
  (30, 6, '2026-01-18T10:42:00-05:00', 'temperature', 1260, 'fahrenheit', null, null, null, false),
  (30, 7, '2026-01-18T12:06:00-05:00', 'temperature', 1658, 'fahrenheit', null, null, null, false),
  (30, 8, '2026-01-18T14:50:00-05:00', 'temperature', 2010, 'fahrenheit', null, null, null, false),
  (30, 9, '2026-01-18T16:00:00-05:00', 'temperature', 2072, 'fahrenheit', null, null, null, false),
  (30, 10, '2026-01-18T16:11:00-05:00', 'temperature', 2077, 'fahrenheit', null, null, null, false),
  (30, 11, '2026-01-18T16:11:00-05:00', 'shutoff', null, null, null, null, 'dropped - unsure if I saw this or not, I might just be saying that it was down and this was the temp at the time? So it''s cooling down?', true),
  (31, 1, '2026-01-19T11:15:00-05:00', 'start', null, null, null, null, null, false),
  (31, 2, '2026-01-19T11:15:00-05:00', 'switch', null, null, 'Switch 1', 'On', null, false),
  (31, 3, '2026-01-19T11:45:00-05:00', 'switch', 410, 'fahrenheit', 'Switch 4', 'On', null, false),
  (31, 4, '2026-01-19T12:10:00-05:00', 'switch', 762, 'fahrenheit', 'Switch 2', 'On', null, false),
  (31, 5, '2026-01-19T13:04:00-05:00', 'switch', 1423, 'fahrenheit', 'Switch 3', 'On', null, false),
  (31, 6, '2026-01-19T15:00:00-05:00', 'temperature', 2117, 'fahrenheit', null, null, null, false),
  (31, 7, '2026-01-19T15:30:00-05:00', 'temperature', 1771, 'fahrenheit', null, null, null, false),
  (32, 1, '2026-02-16T12:30:00-05:00', 'start', null, null, null, null, null, false),
  (32, 2, '2026-02-16T12:30:00-05:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (32, 3, '2026-02-16T13:15:00-05:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (32, 4, '2026-02-16T14:00:00-05:00', 'switch', null, null, 'Switch 2', 'On', null, false),
  (32, 5, '2026-02-16T14:45:00-05:00', 'switch', 804, 'fahrenheit', 'Switch 1', 'On', null, false),
  (32, 6, '2026-02-16T16:40:00-05:00', 'temperature', 1503, 'fahrenheit', null, null, null, false),
  (33, 1, '2026-02-19T18:00:00-05:00', 'start', null, null, null, null, null, false),
  (33, 2, '2026-02-19T18:00:00-05:00', 'switch', null, null, 'Switch 4', 'On', null, false),
  (33, 3, '2026-02-19T18:51:00-05:00', 'switch', null, null, 'Switch 3', 'On', null, false),
  (33, 4, '2026-02-19T19:37:00-05:00', 'switch', 374, 'fahrenheit', 'Switch 2', 'On', null, false),
  (33, 5, '2026-02-19T20:37:00-05:00', 'switch', 926, 'fahrenheit', 'Switch 1', 'On', null, false),
  (33, 6, '2026-02-19T22:12:00-05:00', 'temperature', 1558, 'fahrenheit', null, null, null, false),
  (33, 7, '2026-02-19T22:45:00-05:00', 'temperature', 1693, 'fahrenheit', null, null, null, false),
  (33, 8, '2026-02-19T23:00:00-05:00', 'temperature', 1757, 'fahrenheit', null, null, null, false);

create temp table hist_repairs (kiln text, done_on date, work text);
insert into hist_repairs values
  ('Paragon', '2026-01-15', 'Replaced the element'),
  ('Evenheat', '2026-01-17', 'Replaced the elements'),
  ('Evenheat', '2026-12-08', 'Replaced the second element and all the switches and wires');

do $$
declare
  kname text;
  k record;
  matches int;
  f record;
  preset record;
  lid uuid;
  added int := 0;
  skipped int := 0;
  r record;
  line text;
begin
  foreach kname in array array['Evenheat', 'Paragon'] loop
    select count(*) into matches
    from public.studio_kilns sk
    join public.collections c on c.id = sk.collection_id and c.is_studio
    where sk.name ilike '%' || kname || '%'
      and exists (select 1 from public.admins a where a.user_id = c.owner_id);
    if matches <> 1 then
      raise exception 'Expected one kiln named like "%" in your studio, found %. Nothing was imported.', kname, matches;
    end if;
  end loop;

  for f in select * from hist_firings order by fid loop
    select sk.id, sk.collection_id, sk.kiln_type, c.owner_id into k
    from public.studio_kilns sk
    join public.collections c on c.id = sk.collection_id and c.is_studio
    where sk.name ilike '%' || f.kiln || '%'
      and exists (select 1 from public.admins a where a.user_id = c.owner_id);

    if exists (
      select 1 from public.kiln_loads l
      where l.kiln_id = k.id and l.status = 'fired' and l.fired_on = f.fired_on
        and l.firing_type = f.firing_type::public.firing_type
    ) then
      skipped := skipped + 1;
      continue;
    end if;

    -- The studio's own firing of that kind and cone, if it has one: this kiln's first.
    select cf.id, cf.name, cf.temperature, cf.temperature_unit, cf.atmosphere, cf.kiln_type, cf.schedule_notes into preset
    from public.collection_firings cf
    where cf.collection_id = k.collection_id
      and cf.firing_type = f.firing_type::public.firing_type
      and cf.cone = f.cone
      and (cf.kiln_id = k.id or cf.kiln_id is null)
    order by (cf.kiln_id = k.id) desc nulls last, cf.created_at
    limit 1;

    insert into public.kiln_loads (collection_id, preset_id, name, firing_type, cone, temperature, temperature_unit,
      atmosphere, kiln_type, schedule_notes, status, fired_on, fired_by, created_by, created_at, kiln_id)
    values (
      k.collection_id, preset.id,
      coalesce(preset.name, case f.firing_type when 'bisque' then 'Bisque' else 'Glaze' end || ' firing, cone ' || f.cone),
      f.firing_type::public.firing_type, f.cone, preset.temperature, preset.temperature_unit,
      preset.atmosphere, coalesce(preset.kiln_type, k.kiln_type), preset.schedule_notes,
      'fired', f.fired_on, k.owner_id, k.owner_id,
      (select min(e.at) from hist_events e where e.fid = f.fid), k.id
    )
    returning id into lid;

    insert into public.kiln_load_events (load_id, kind, at, temperature, temperature_unit, switch_name,
      switch_setting, note, time_unknown, created_by, created_at)
    select lid, e.kind::public.kiln_event_kind, e.at, e.temperature, e.temperature_unit::public.temperature_unit,
      e.switch_name, e.switch_setting, e.note, e.time_unknown, k.owner_id, e.at + e.seq * interval '1 millisecond'
    from hist_events e where e.fid = f.fid order by e.seq;

    added := added + 1;
  end loop;

  -- How each kiln's switches work, unless that's already been set up:
  -- the Evenheat has four on/off switches, the Paragon one Low / Medium / High dial.
  update public.studio_kilns sk
  set switch_kind = case when sk.name ilike '%evenheat%' then 'on_off' else 'dial' end,
      dial_settings = case when sk.name ilike '%evenheat%' then '{}'::text[] else array['Low', 'Medium', 'High'] end,
      switches = case when cardinality(sk.switches) > 0 then sk.switches
                      when sk.name ilike '%evenheat%' then array['Switch 1', 'Switch 2', 'Switch 3', 'Switch 4']
                      else array['Dial'] end,
      controls = case when 'switches' = any (sk.controls) then sk.controls else sk.controls || array['switches'] end
  from public.collections c
  where c.id = sk.collection_id and c.is_studio and sk.switch_kind is null
    and (sk.name ilike '%evenheat%' or sk.name ilike '%paragon%')
    and exists (select 1 from public.admins a where a.user_id = c.owner_id);

  -- Repairs go in the kiln's notes, oldest first.
  for r in select * from hist_repairs order by done_on loop
    line := to_char(r.done_on, 'Mon FMDD, YYYY') || ': ' || r.work;
    update public.studio_kilns sk
    set notes = left(case when coalesce(sk.notes, '') = '' then 'Repairs:' || chr(10) || line
                          when position('Repairs:' in sk.notes) = 0 then sk.notes || chr(10) || chr(10) || 'Repairs:' || chr(10) || line
                          else sk.notes || chr(10) || line end, 1000)
    from public.collections c
    where c.id = sk.collection_id and c.is_studio
      and sk.name ilike '%' || r.kiln || '%'
      and exists (select 1 from public.admins a where a.user_id = c.owner_id)
      and position(line in coalesce(sk.notes, '')) = 0;
  end loop;

  raise notice 'Imported % firings (% already there, skipped).', added, skipped;
end;
$$;

-- What's there now, per kiln.
select sk.name as kiln, count(l.id) as fired_loads, min(l.fired_on) as first, max(l.fired_on) as last,
  sk.switch_kind, sk.switches, sk.dial_settings, sk.elements_replaced_on, sk.notes
from public.studio_kilns sk
join public.collections c on c.id = sk.collection_id and c.is_studio
left join public.kiln_loads l on l.kiln_id = sk.id and l.status = 'fired'
where exists (select 1 from public.admins a where a.user_id = c.owner_id)
group by sk.id
order by sk.name;
