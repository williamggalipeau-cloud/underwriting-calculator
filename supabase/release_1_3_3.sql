-- Baywise 1.3.3: "Report a problem".
-- Run this once in Supabase → SQL Editor. It is safe to run again.
--
-- Why: a button on every page lets anyone in your firm say what went wrong. Baywise adds the page, the portfolio
-- and asset open, the version and phone or computer. Your firm's Admins see the list in Setup → Firm and mark each
-- report done. No email is sent.
--
-- What this script makes:
--   1. problem_reports        one row per report: the firm, when, who, what they wrote, what Baywise added, and
--                             when and by whom it was marked done.
--   2. problem_report_send    anyone in the firm (Admin, User or Read Only) adds a report, under their own name.
--   3. problem_report_list    an Admin of the firm reads that firm's reports.
--   4. problem_report_done    an Admin of the firm marks a report done, or open again.
-- Nobody signed in can read or write the table directly; everything goes through the three functions, and each
-- checks the person's role in that firm. One firm never sees another firm's reports.

create table if not exists public.problem_reports (
  id           bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  at           timestamptz not null default now(),
  by_email     text,
  body         text not null check (char_length(body) between 1 and 2000),
  context      jsonb not null default '{}'::jsonb,
  done_at      timestamptz,
  done_by      text
);
create index if not exists problem_reports_ws_at on public.problem_reports (workspace_id, at desc);
alter table public.problem_reports enable row level security;
revoke all on public.problem_reports from anon, authenticated;

create or replace function public.problem_report_send(ws uuid, body text, context jsonb default '{}'::jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  words text := left(btrim(coalesce(body, '')), 2000);
  new_id bigint;
begin
  if not public.ws_can(ws, array['owner', 'editor', 'viewer']) then
    raise exception 'Only a person of the firm can report a problem.' using errcode = '42501';
  end if;
  if words = '' then
    raise exception 'A report needs some words.' using errcode = '22023';
  end if;
  -- At most 50 reports a day from one person, so a stuck button cannot fill the list.
  if (select count(*) from public.problem_reports r
       where r.workspace_id = ws and r.by_email = (auth.jwt() ->> 'email') and r.at > now() - interval '1 day') >= 50 then
    raise exception 'Too many reports today. Try again tomorrow.' using errcode = '54000';
  end if;
  insert into public.problem_reports (workspace_id, by_email, body, context)
    values (ws, auth.jwt() ->> 'email', words,
            case when jsonb_typeof(context) = 'object' and pg_column_size(context) < 4000 then context else '{}'::jsonb end)
    returning id into new_id;
  return new_id;
end $$;

create or replace function public.problem_report_list(ws uuid)
returns table (id bigint, at timestamptz, by_email text, body text, context jsonb, done_at timestamptz, done_by text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.ws_can(ws, array['owner']) then
    raise exception 'Only an Admin of the firm can read its reports.' using errcode = '42501';
  end if;
  return query
    select r.id, r.at, r.by_email, r.body, r.context, r.done_at, r.done_by
      from public.problem_reports r
     where r.workspace_id = ws
     order by (r.done_at is not null), r.at desc
     limit 500;
end $$;

create or replace function public.problem_report_done(ws uuid, report bigint, done boolean default true)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.ws_can(ws, array['owner']) then
    raise exception 'Only an Admin of the firm can mark a report done.' using errcode = '42501';
  end if;
  update public.problem_reports r
     set done_at = case when done then now() else null end,
         done_by = case when done then auth.jwt() ->> 'email' else null end
   where r.id = report and r.workspace_id = ws;
end $$;

revoke execute on function public.problem_report_send(uuid, text, jsonb), public.problem_report_list(uuid), public.problem_report_done(uuid, bigint, boolean) from public, anon;
grant execute on function public.problem_report_send(uuid, text, jsonb), public.problem_report_list(uuid), public.problem_report_done(uuid, bigint, boolean) to authenticated;
