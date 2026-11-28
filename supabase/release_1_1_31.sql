-- Baywise 1.1.31: security fixes from the end-to-end review of 1.1.30
-- (docs/review-1.1.30/FINDINGS.md, items F2, F3 and part of F9).
--
-- Run once in the Supabase SQL editor, after setup.sql and firm_records.sql.
-- Safe to run again. It changes rules and functions only: no data is read,
-- changed or removed.
--
-- 1. Invites: an invite is claimed, and a person is added directly, only for
--    an account whose email address has been confirmed. This used to rest on
--    the "Confirm email" setting in the dashboard staying on.
-- 2. The rule that let an owner delete the whole firm (with its history and
--    change log) is removed. The app archives a firm; it never deletes one.
-- 3. The old whole-file save refuses a firm that is archived or has moved to
--    record-by-record saving, and a note cannot be logged on an archived firm.

-- ── 1. Invites need a confirmed email ───────────────────────────────────────
create or replace function public.claim_invites()
returns integer language plpgsql security definer set search_path = public, auth as $$
declare
  n integer;
begin
  if not exists (
    select 1 from auth.users
     where id = auth.uid()
       and email_confirmed_at is not null
       and lower(email) = lower(auth.jwt() ->> 'email')
  ) then
    return 0;
  end if;
  insert into public.workspace_members (workspace_id, user_id, email, role)
  select workspace_id, auth.uid(), lower(auth.jwt() ->> 'email'), role
    from public.workspace_invites where lower(email) = lower(auth.jwt() ->> 'email')
  on conflict (workspace_id, user_id) do nothing;
  get diagnostics n = row_count;
  delete from public.workspace_invites where lower(email) = lower(auth.jwt() ->> 'email');
  return n;
end $$;

create or replace function public.add_member(ws uuid, member_email text, member_role text default 'editor')
returns text language plpgsql security definer set search_path = public, auth as $$
declare
  uid uuid;
begin
  if not public.ws_can(ws, array['owner']) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if member_role not in ('owner', 'editor', 'viewer') then
    raise exception 'bad role';
  end if;
  -- An account that exists but never confirmed its email gets an invite, not a membership.
  select id into uid from auth.users where lower(email) = lower(member_email) and email_confirmed_at is not null;
  if uid is null then
    insert into public.workspace_invites (workspace_id, email, role) values (ws, lower(member_email), member_role)
    on conflict (workspace_id, email) do update set role = excluded.role;
    insert into public.audit_log (workspace_id, area, item, note) values (ws, 'Members', member_email, 'Invited as ' || member_role);
    return 'invited';
  end if;
  insert into public.workspace_members (workspace_id, user_id, email, role) values (ws, uid, lower(member_email), member_role)
  on conflict (workspace_id, user_id) do update set role = excluded.role;
  insert into public.audit_log (workspace_id, area, item, note) values (ws, 'Members', member_email, 'Added as ' || member_role);
  return 'added';
end $$;

-- ── 2. A firm cannot be deleted ─────────────────────────────────────────────
drop policy if exists ws_delete on public.workspaces;
revoke delete on public.workspaces from authenticated;

-- ── 3. The old whole-file save: not on an archived or moved firm ────────────
-- (to_jsonb is used so the check also works on a database where the
-- archived and storage columns have not been added yet.)
create or replace function public.save_workspace(ws uuid, expected_version integer, new_data jsonb, changes jsonb default '[]'::jsonb, new_name text default null)
returns integer language plpgsql security definer set search_path = public as $$
declare
  cur public.workspaces;
  c jsonb;
begin
  if not public.ws_can(ws, array['owner', 'editor']) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.workspaces w
     where w.id = ws
       and (coalesce((to_jsonb(w) ->> 'archived')::boolean, false) or to_jsonb(w) ->> 'storage' = 'records')
  ) then
    raise exception 'this firm is archived or is saved record by record' using errcode = '42501';
  end if;
  select * into cur from public.workspaces where id = ws for update;
  if cur.id is null then
    raise exception 'not found';
  end if;
  if cur.version <> expected_version then
    raise exception 'conflict: version %', cur.version using errcode = '40001';
  end if;
  insert into public.workspace_versions (workspace_id, version, data, saved_by, saved_by_email, saved_at)
  values (ws, cur.version, cur.data, cur.updated_by, cur.updated_by_email, cur.updated_at);
  update public.workspaces
     set data = new_data,
         name = coalesce(new_name, name),
         version = cur.version + 1,
         updated_by = auth.uid(),
         updated_by_email = auth.jwt() ->> 'email',
         updated_at = now()
   where id = ws;
  for c in select * from jsonb_array_elements(coalesce(changes, '[]'::jsonb)) loop
    insert into public.audit_log (workspace_id, version, area, item, field, path, from_value, to_value, note)
    values (ws, cur.version + 1, c ->> 'area', c ->> 'item', c ->> 'field', c -> 'path', c -> 'from', c -> 'to', c ->> 'note');
  end loop;
  return cur.version + 1;
end $$;

create or replace function public.log_note(ws uuid, note_text text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.ws_can(ws, array['owner', 'editor']) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.workspaces w where w.id = ws and coalesce((to_jsonb(w) ->> 'archived')::boolean, false)) then
    raise exception 'this firm is archived' using errcode = '42501';
  end if;
  insert into public.audit_log (workspace_id, area, item, note) values (ws, 'Workspace', note_text, note_text);
end $$;

-- The functions keep the grants setup.sql gave them (signed-in users only).
revoke execute on function public.claim_invites() from public, anon;
revoke execute on function public.add_member(uuid, text, text) from public, anon;
revoke execute on function public.save_workspace(uuid, integer, jsonb, jsonb, text) from public, anon;
revoke execute on function public.log_note(uuid, text) from public, anon;
grant execute on function public.claim_invites() to authenticated;
grant execute on function public.add_member(uuid, text, text) to authenticated;
grant execute on function public.save_workspace(uuid, integer, jsonb, jsonb, text) to authenticated;
grant execute on function public.log_note(uuid, text) to authenticated;

-- ── Check (read-only): run after the script ─────────────────────────────────
-- Expect: no row from the first query, and prosecdef = true with a
-- search_path for all four functions in the second.
--   select policyname from pg_policies where schemaname = 'public' and policyname = 'ws_delete';
--   select proname, prosecdef, proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
--    where n.nspname = 'public' and proname in ('claim_invites', 'add_member', 'save_workspace', 'log_note');
