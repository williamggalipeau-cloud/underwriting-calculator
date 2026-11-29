-- Model Fund I: clear the capital activity rows typed in by hand, so the
-- sample's own rows take their place (user, 11/29: "sample data").
--
-- Why: the eight rows on the live firm were entered by hand in round amounts
-- (seven line draws and one $30,000,000 capital call). Since 1.1.32 changed
-- each asset's loan and equity, they no longer tie to the assets. The sample
-- load leaves rows it did not make alone, so it cannot fix them by itself.
--
-- What this does: on the portfolio named "Model Fund I", where the capital
-- activity holds no sample row (ids starting "sca-"), the list is emptied.
-- The next Baywise release that loads sample data (1.1.33, version 17) then
-- adds one line draw per purchase, from each asset's own equity, and keeps
-- them in step at later releases. Until then Portfolio Return shows the
-- modelled calls, as it does for a portfolio with no capital activity.
--
-- What it does not touch: any other portfolio, any asset, and a Model Fund I
-- that already has the sample's rows. The row's earlier state is kept in
-- firm_record_versions by the trigger, so it can be restored.
--
-- Before running: close Baywise in every tab, so an open window does not
-- save the old list back. Run once, in Supabase → SQL Editor. Running it
-- again changes nothing.

-- 1. What will be cleared (look before you run step 2).
select workspace_id, key, version,
       jsonb_array_length(data -> 'capitalActivity') as rows_to_clear,
       (select sum((a ->> 'amount')::numeric) from jsonb_array_elements(data -> 'capitalActivity') a) as total_amount
from public.firm_records
where kind = 'fund' and key = 'Model Fund I' and not deleted
  and jsonb_array_length(coalesce(data -> 'capitalActivity', '[]'::jsonb)) > 0
  and not exists (select 1 from jsonb_array_elements(data -> 'capitalActivity') a where a ->> 'id' like 'sca-%');

-- 2. Clear them.
update public.firm_records
set data = jsonb_set(data, '{capitalActivity}', '[]'::jsonb),
    version = version + 1,
    updated_at = now()
where kind = 'fund' and key = 'Model Fund I' and not deleted
  and jsonb_array_length(coalesce(data -> 'capitalActivity', '[]'::jsonb)) > 0
  and not exists (select 1 from jsonb_array_elements(data -> 'capitalActivity') a where a ->> 'id' like 'sca-%');

-- 3. Check: should show 0 rows for Model Fund I.
select workspace_id, key, version, jsonb_array_length(data -> 'capitalActivity') as rows_now
from public.firm_records
where kind = 'fund' and key = 'Model Fund I' and not deleted;
