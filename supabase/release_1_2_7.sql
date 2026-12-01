-- Baywise 1.2.7: a sold asset is locked in the database too.
--
-- Run once in the Supabase SQL editor, after firm_records.sql and
-- release_1_1_34.sql. Safe to run again. It adds one trigger: no data is
-- read out, changed or removed by running it.
--
-- What it does. The app already locks an asset once its sale has closed
-- (lib/soldLock.js): everything can be read, nothing can be changed, and an
-- administrator can unlock it for 24 hours with a reason. This script holds
-- the same rule in the database, so it also holds for anyone going around the
-- app. For an asset whose whole sale has closed (its record carries the sale
-- date) and that is not unlocked right now:
--   - a change to the asset's record is turned away: the record stays as it
--     was, and the database writes a line in the change log saying so;
--   - the asset cannot be deleted;
--   - the one thing that may change is the lock record itself (unlocking),
--     and only when the person is an administrator (the "owner" role).
-- The save itself never fails because of this rule: other records saved in
-- the same step go through as usual.
--
-- Not covered here: a partial sale (some units sold). The app locks the units
-- sold; the database rule covers whole-asset sales only. The app's own sample
-- assets (keys starting "sample-") are left out, so a release can refresh them.

create or replace function public.firm_records_sold_lock()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  sold_on text := old.data #>> '{inputs,realizedSaleDate}';
  open_until text := old.data #>> '{inputs,soldLock,unlockedUntil}';
  lock_old jsonb := old.data #> '{inputs,soldLock}';
  lock_new jsonb := new.data #> '{inputs,soldLock}';
  kept jsonb;
begin
  if old.kind <> 'deal' or old.key like 'sample-%' then return new; end if;
  -- Not sold (or the sale date is still ahead): nothing to do.
  if sold_on is null or sold_on !~ '^\d{4}-\d{2}-\d{2}$' or sold_on > to_char(now() at time zone 'utc', 'YYYY-MM-DD') then return new; end if;
  -- Unlocked by an administrator and the 24 hours are still running.
  if open_until is not null and open_until ~ '^\d{4}-\d{2}-\d{2}T' and open_until::timestamptz > now() then return new; end if;
  -- Locked. Nothing changed but the lock record: allowed for an administrator.
  if new.deleted is not distinct from old.deleted
     and (new.data #- '{inputs,soldLock}') is not distinct from (old.data #- '{inputs,soldLock}') then
    if lock_new is not distinct from lock_old or public.ws_can(old.workspace_id, array['owner']) then return new; end if;
  end if;
  -- Anything else is turned away: the record stays as it was. An
  -- administrator's change to the lock record in the same save is kept.
  kept := old.data;
  if lock_new is distinct from lock_old and lock_new is not null and public.ws_can(old.workspace_id, array['owner']) then
    kept := jsonb_set(old.data, '{inputs,soldLock}', lock_new, true);
  end if;
  insert into public.audit_log (workspace_id, version, area, item, field, note)
  values (old.workspace_id, old.version, 'Saved record', 'deal/' || old.key, 'Turned away',
          'A change to a sold, locked asset was not saved. Recorded by the database');
  new.data := kept;
  new.deleted := old.deleted;
  return new;
end $$;
revoke all on function public.firm_records_sold_lock() from public, anon, authenticated;
drop trigger if exists firm_records_sold_lock on public.firm_records;
create trigger firm_records_sold_lock before update on public.firm_records
  for each row execute function public.firm_records_sold_lock();

-- ── Check (read-only): run after the script ────────────────────────────────
-- Expect one row.
--   select tgname from pg_trigger where tgname = 'firm_records_sold_lock' and not tgisinternal;
