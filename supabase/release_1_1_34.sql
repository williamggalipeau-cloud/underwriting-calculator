-- Baywise 1.1.34: the rest of the security items from the end-to-end review
-- of 1.1.30 (docs/review-1.1.30/FINDINGS.md, items F4 and F5).
--
-- Run once in the Supabase SQL editor, after firm_records.sql and
-- tenant_credit.sql. Safe to run again. It adds one trigger and replaces one
-- rule: no data is read, changed or removed.
--
-- 1. The change log (F4). The app sends the list of what changed with each
--    save, and the database stored that list as given. Someone going around
--    the app could save with an empty list, or a made-up one. From now on the
--    database also writes its own line for every record that is created,
--    changed, deleted or restored. That line cannot be left out or altered.
--    The Change Log screen hides these lines unless "Show the database's own
--    lines" is ticked.
-- 2. Tenant credit files (F5). Changing a credit file's row re-checks that
--    its lease belongs to the same firm, as adding one already did.

-- ── 1. The database's own change-log line per saved record ─────────────────
create or replace function public.firm_records_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'local_log' then return null; end if;
  if tg_op = 'UPDATE' and new.data is not distinct from old.data
     and new.deleted is not distinct from old.deleted and new.sort is not distinct from old.sort then
    return null;
  end if;
  insert into public.audit_log (workspace_id, version, area, item, field, note)
  values (new.workspace_id, new.version, 'Saved record', new.kind || '/' || new.key,
          case when tg_op = 'INSERT' then 'Created'
               when new.deleted and not old.deleted then 'Deleted'
               when old.deleted and not new.deleted then 'Restored' else 'Changed' end,
          'Recorded by the database');
  return null;
end $$;
revoke all on function public.firm_records_audit() from public, anon, authenticated;
drop trigger if exists firm_records_audit on public.firm_records;
create trigger firm_records_audit after insert or update on public.firm_records
  for each row execute function public.firm_records_audit();

-- ── 2. Tenant credit: a changed row must still point at a lease of the firm ─
drop policy if exists credit_update on public.lease_credit_documents;
create policy credit_update on public.lease_credit_documents for update
  using (public.ws_can(workspace_id, array['owner', 'editor']))
  with check (public.ws_can(workspace_id, array['owner', 'editor'])
              and exists (select 1 from public.lease_documents l where l.id = lease_id and l.workspace_id = lease_credit_documents.workspace_id));

-- ── Check (read-only): run after the script ────────────────────────────────
-- Expect one row from each query.
--   select tgname from pg_trigger where tgname = 'firm_records_audit' and not tgisinternal;
--   select policyname from pg_policies where schemaname = 'public' and policyname = 'credit_update'
--    and with_check like '%lease_documents%';
