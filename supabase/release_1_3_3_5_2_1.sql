-- 1.3.3.5.2.1 (open list R17): a sign-in that has been signed out stops at the door.
--
-- Why (12/4): one open copy of Baywise sent a save of the firm's settings about 127 times a second from 12/3 1:30am
-- Pacific, every one refused as a conflict, and held the database near 100% CPU. Signing every session out
-- (delete from auth.sessions) did not stop it: the copy's access token stays valid until it expires, and the database
-- still had to read each 460 KB save before refusing it.
--
-- What this does: before each request through the API, the database checks that the sign-in the request carries is
-- still a session. A request from a signed-out sign-in is turned away before any of its data is read. Requests with no
-- sign-in (the public key) and the night backup (which signs in with its own key, no session) are not affected.
-- Signing in again works as before. It costs one look-up by id per request.
--
-- Run it once in the Supabase SQL editor (as the postgres user). To undo it, run the two lines at the end.
--
-- Found later the same morning: this was not the cause. The retries came from the API layer itself, on the code the
-- save refused with (40001), not from a browser; release_1_3_3_5_2_1_conflict.sql is the fix that stopped them. The
-- user ran this script on 12/4 at about 5:50am Pacific; it does no harm and costs one look-up per request.

create or replace function public.require_live_session()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  sid text := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'session_id';
begin
  if sid is not null and not exists (select 1 from auth.sessions s where s.id = sid::uuid) then
    raise exception 'This sign-in has ended. Sign in again.' using errcode = '28000';
  end if;
end
$$;

revoke all on function public.require_live_session() from public;
grant execute on function public.require_live_session() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request to 'public.require_live_session';
notify pgrst, 'reload config';

-- To undo:
-- alter role authenticator reset pgrst.db_pre_request;
-- notify pgrst, 'reload config';
