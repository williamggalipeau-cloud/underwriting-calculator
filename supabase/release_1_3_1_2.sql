-- Baywise 1.3.1.2: the nightly copy of uploaded files to Google Cloud Storage.
-- Run this once in Supabase → SQL Editor. It is safe to run again.
--
-- Why: Supabase's daily database backups do not include the files in Storage (the PDFs and photos themselves).
-- The Edge Function "backup-files" (supabase/functions/backup-files) copies each file of the three folders
-- (deal-docs, leases, asset-photos) to a bucket in your own Google Cloud. It only adds files; it never deletes.
--
-- What this script makes:
--   1. file_backups       one row per file that has been copied.
--   2. file_backup_runs   one row per run: when, how many copied, how many failed, what is left.
--   3. file_backup_config one row: a random secret the nightly job sends so the function knows the call is the
--                         job's. It is made here, in your database; it is in no file and nobody needs to see it.
--   4. Three functions: the list of files still to copy and the count of them (for the Edge Function only), and
--      the status an Admin sees in Setup → Firm.
--   5. The nightly job (part B, at the end): every night at 2:30 am Pacific (10:30 UTC).
-- Nobody signed in can read or write the three tables directly; an Admin sees the status through the function.

-- ── A. Tables and functions ─────────────────────────────────────────────────
create table if not exists public.file_backups (
  bucket text not null,
  path text not null,
  size bigint,
  copied_at timestamptz not null default now(),
  primary key (bucket, path)
);
create table if not exists public.file_backup_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  copied integer not null default 0,
  failed integer not null default 0,
  remaining integer,
  error text
);
create table if not exists public.file_backup_config (
  one boolean primary key default true check (one),
  secret text not null
);
insert into public.file_backup_config (one, secret)
  values (true, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
  on conflict (one) do nothing;

alter table public.file_backups enable row level security;
alter table public.file_backup_runs enable row level security;
alter table public.file_backup_config enable row level security;
revoke all on public.file_backups, public.file_backup_runs, public.file_backup_config from anon, authenticated;
grant select, insert on public.file_backups to service_role;
grant select, insert, update on public.file_backup_runs to service_role;
grant select on public.file_backup_config to service_role;

-- The files not yet copied, oldest first (for the Edge Function).
create or replace function public.file_backup_pending(max_rows integer default 200)
returns table (bucket text, path text, size bigint)
language sql stable security definer set search_path = public as $$
  select o.bucket_id::text, o.name::text, coalesce((o.metadata->>'size')::bigint, 0)
    from storage.objects o
   where o.bucket_id in ('deal-docs', 'leases', 'asset-photos')
     and not exists (select 1 from public.file_backups b where b.bucket = o.bucket_id and b.path = o.name)
   order by o.created_at, o.name
   limit greatest(1, least(coalesce(max_rows, 200), 1000))
$$;
create or replace function public.file_backup_remaining()
returns integer language sql stable security definer set search_path = public as $$
  select count(*)::integer
    from storage.objects o
   where o.bucket_id in ('deal-docs', 'leases', 'asset-photos')
     and not exists (select 1 from public.file_backups b where b.bucket = o.bucket_id and b.path = o.name)
$$;
revoke execute on function public.file_backup_pending(integer), public.file_backup_remaining() from public, anon, authenticated;
grant execute on function public.file_backup_pending(integer), public.file_backup_remaining() to service_role;

-- What an Admin of a firm sees: that firm's files and how many are copied, and the last runs.
create or replace function public.file_backup_status(ws uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  total integer; done integer; last_run public.file_backup_runs; last_ok timestamptz;
begin
  if not public.ws_can(ws, array['owner']) then
    raise exception 'Only an Admin of the firm can see the file backup.' using errcode = '42501';
  end if;
  select count(*), count(b.path) into total, done
    from storage.objects o
    left join public.file_backups b on b.bucket = o.bucket_id and b.path = o.name
   where o.bucket_id in ('deal-docs', 'leases', 'asset-photos')
     and split_part(o.name, '/', 1) = ws::text;
  select * into last_run from public.file_backup_runs order by id desc limit 1;
  select max(finished_at) into last_ok from public.file_backup_runs where finished_at is not null and error is null;
  return jsonb_build_object(
    'set_up', true,
    'files', coalesce(total, 0),
    'copied', coalesce(done, 0),
    'last_run_at', coalesce(last_run.finished_at, last_run.started_at),
    'last_error', last_run.error,
    'last_ok_at', last_ok
  );
end $$;
revoke execute on function public.file_backup_status(uuid) from public, anon;
grant execute on function public.file_backup_status(uuid) to authenticated;

-- ── B. The nightly job ──────────────────────────────────────────────────────
-- Every night at 10:30 UTC (2:30 am Pacific in winter, 3:30 am in summer) the database calls the function.
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'baywise-file-backup';
  perform cron.schedule(
    'baywise-file-backup',
    '30 10 * * *',
    $job$
      select net.http_post(
        url := 'https://nydqmigxorahfkfpkjnq.supabase.co/functions/v1/backup-files',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-backup-secret', (select secret from public.file_backup_config limit 1)),
        body := '{}'::jsonb,
        timeout_milliseconds := 150000
      );
    $job$
  );
end $$;
