-- Baywise 1.2.20: a data service's files are kept whole, every market.
--
-- Run once in the Supabase SQL editor, after firm_records.sql. Safe to run
-- again. It adds one table and three functions: no data is read out, changed
-- or removed by running it.
--
-- What it does. Until now an upload from a data service kept only the markets
-- matched to the firm's submarkets, with the firm's settings. The whole files
-- are too large to keep there (several megabytes), so they get a table of
-- their own, one row per part of a file (a series, a table, or the file's
-- description). The app then brings a new market in from what is held, with
-- no second upload.
--   - A firm reads only its own rows (the same rule as firm_records).
--   - Rows are written only through save_service_parts, by an owner or editor.
--   - Rows are removed only through remove_service_files, by an owner.
-- One script serves every later upload, every data service and every firm.

create table if not exists public.service_files (
  workspace_id     uuid not null references public.workspaces(id) on delete cascade,
  file             text not null,
  part             text not null,
  data             jsonb not null,
  updated_by_email text default (auth.jwt() ->> 'email'),
  updated_at       timestamptz not null default now(),
  primary key (workspace_id, file, part)
);

alter table public.service_files enable row level security;
drop policy if exists service_files_select on public.service_files;
create policy service_files_select on public.service_files for select
  using (public.ws_can(workspace_id, array['owner', 'editor', 'viewer']));
-- Writes go through the functions below only (no insert/update/delete policies).
grant select on public.service_files to authenticated;

-- parts: [{ part, data }]. fresh = true clears what is held for the file first
-- (the first call of an upload); later calls add the remaining parts.
create or replace function public.save_service_parts(ws uuid, file_name text, parts jsonb, fresh boolean default false)
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer := 0;
  p jsonb;
begin
  if not public.ws_can(ws, array['owner', 'editor']) then raise exception 'not allowed' using errcode = '42501'; end if;
  if file_name is null or length(file_name) = 0 or length(file_name) > 300 then raise exception 'a file name is needed'; end if;
  if fresh then delete from public.service_files where workspace_id = ws and file = file_name; end if;
  for p in select * from jsonb_array_elements(coalesce(parts, '[]'::jsonb)) loop
    insert into public.service_files (workspace_id, file, part, data, updated_by_email, updated_at)
    values (ws, file_name, p ->> 'part', p -> 'data', auth.jwt() ->> 'email', now())
    on conflict (workspace_id, file, part) do update set data = excluded.data, updated_by_email = excluded.updated_by_email, updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;

-- files: the file names to remove, or null for everything the firm holds.
create or replace function public.remove_service_files(ws uuid, files text[] default null)
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  if not public.ws_can(ws, array['owner']) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.service_files where workspace_id = ws and (files is null or file = any(files));
  get diagnostics n = row_count;
  insert into public.audit_log (workspace_id, version, area, item, field, note)
  values (ws, (select version from public.workspaces where id = ws), 'Market Data', 'Data service', 'files', format('%s part(s) of data service files removed', n));
  return n;
end $$;

revoke all on function public.save_service_parts(uuid, text, jsonb, boolean) from public;
revoke all on function public.remove_service_files(uuid, text[]) from public;
grant execute on function public.save_service_parts(uuid, text, jsonb, boolean) to authenticated;
grant execute on function public.remove_service_files(uuid, text[]) to authenticated;
