-- Baywise 1.3.1: the Developer role, and the last Admin cannot be changed to another role.
--
-- Run once in the Supabase SQL editor. Safe to run again. It adds one column,
-- replaces one function and marks one person per firm. No data is read out or
-- removed by running it.
--
-- What it does.
-- 1. Roles. The app now shows four roles: Developer, Admin, User and Read
--    Only. In the database nothing is renamed: Admin is "owner", User is
--    "editor", Read Only is "viewer", so everyone keeps the access they have.
--    A Developer is an Admin with the new "developer" mark on their row.
-- 2. The mark is set here, in the SQL editor, and nowhere in the app: an
--    Admin cannot give it out. This script gives it to the first Admin of
--    each firm that has no Developer yet (for your firm, that is you). To
--    give or take it by hand:
--      update public.workspace_members set developer = true  where lower(email) = lower('person@example.com') and role = 'owner';
--      update public.workspace_members set developer = false where lower(email) = lower('person@example.com');
-- 3. Changing a person's role. Until now the last Admin could not be removed;
--    from now on they also cannot be changed to User or Read Only.
--
-- Until this script is run the app works as before, with no Developer: the
-- sample data menu is then shown to no one who is signed in.

alter table public.workspace_members add column if not exists developer boolean not null default false;

update public.workspace_members m set developer = true
 where m.role = 'owner'
   and not exists (select 1 from public.workspace_members d where d.workspace_id = m.workspace_id and d.developer)
   and m.user_id = (select o.user_id from public.workspace_members o where o.workspace_id = m.workspace_id and o.role = 'owner' order by o.added_at, o.user_id limit 1);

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
  -- 1.3.1: the last Admin cannot be changed to another role (remove_member already refuses to remove them).
  if member_role <> 'owner'
     and exists (select 1 from public.workspace_members where workspace_id = ws and lower(email) = lower(member_email) and role = 'owner')
     and (select count(*) from public.workspace_members where workspace_id = ws and role = 'owner' and lower(email) <> lower(member_email)) = 0 then
    raise exception 'a workspace needs at least one owner';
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
  -- 1.3.1: the Developer mark goes with the Admin role only.
  update public.workspace_members set developer = false where workspace_id = ws and user_id = uid and role <> 'owner';
  insert into public.audit_log (workspace_id, area, item, note) values (ws, 'Members', member_email, 'Added as ' || member_role);
  return 'added';
end $$;

revoke execute on function public.add_member(uuid, text, text) from public, anon;
grant execute on function public.add_member(uuid, text, text) to authenticated;
