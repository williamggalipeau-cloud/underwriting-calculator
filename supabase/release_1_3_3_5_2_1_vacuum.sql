-- 1.3.3.5.2.1 (open list R17, 12/4): give back the space the refused-save loop left behind.
--
-- From 12/3 1:30am to 12/4 5:59am Pacific one save of the firm's settings was refused and retried about 13 million
-- times. Each try wrote the settings record's large text (TOAST) and was then rolled back. Autovacuum has marked that
-- space free, but Postgres keeps the file at its size: on 12/4 at 10:25am Pacific the firm_records table held about
-- 0.7 MB of live data in a 316 MB file (the whole database: 354 MB).
--
-- VACUUM FULL rewrites the table with only its live rows. It changes no data. It locks firm_records for the few
-- seconds it takes, so run it when nobody is saving (the app retries a save that waits).
--
-- Run in the Supabase SQL editor on its own (VACUUM cannot run inside a transaction block).
vacuum (full, analyze) public.firm_records;

-- Check afterwards (expect well under 5 MB):
-- select pg_size_pretty(pg_total_relation_size('public.firm_records'));
