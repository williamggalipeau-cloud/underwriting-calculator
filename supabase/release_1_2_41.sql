-- Baywise 1.2.41: a viewer can never use Chat or have a document read in the app.
--
-- Run once in the Supabase SQL editor, after release_1_2_10.sql. Safe to run
-- again. It replaces one function. No data is read out, changed or removed by
-- running it.
--
-- What it does. Chat and reading a document in the app (a loan document, an
-- offer letter, and from 1.2.41 a lease or a rent roll) each cost money, and
-- both ask this function first whether the person may. Until now the answer
-- was yes for anyone an owner had put on the Chat list, whatever their role.
-- From now on a viewer (read only access) is always answered no, with the
-- reason "viewer", even if their email is on the list. The app shows a viewer
-- the chat box and the Read buttons greyed, with a line saying why (the user,
-- 12/3: "I'd like view only user to be able to see that the function exists,
-- just not use it").
--
-- The function is the one in release_1_2_10.sql with that one check added.

create or replace function public.chat_gate(ws uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  my_role  text := public.ws_role(ws);
  my_email text := lower(auth.jwt() ->> 'email');
  on_list  boolean;
  s        public.chat_settings%rowtype;
  this_month date := date_trunc('month', now() at time zone 'utc')::date;
  u        public.chat_usage%rowtype;
  lim      numeric;
  spent    numeric;
begin
  if my_role is null then
    return jsonb_build_object('allowed', false, 'reason', 'not_member');
  end if;
  -- 1.2.41: a viewer reads; a viewer never asks Claude anything (Chat, or a document read in the app), on the list or not.
  if my_role = 'viewer' then
    return jsonb_build_object('allowed', false, 'reason', 'viewer', 'role', my_role, 'email', my_email);
  end if;
  select exists (select 1 from public.chat_access a where a.workspace_id = ws and a.email = my_email) into on_list;
  if not on_list then
    return jsonb_build_object('allowed', false, 'reason', 'not_on_list', 'role', my_role, 'email', my_email);
  end if;
  select * into s from public.chat_settings where workspace_id = ws;
  select * into u from public.chat_usage where workspace_id = ws and month = this_month;
  lim := coalesce(s.monthly_limit_usd, 20);
  spent := coalesce(u.cost_usd, 0);
  return jsonb_build_object(
    'allowed', spent < lim,
    'reason', case when spent < lim then null else 'limit_reached' end,
    'role', my_role, 'email', my_email,
    'model', coalesce(s.model, 'claude-sonnet-5-5'),
    'limit', lim, 'spent', round(spent, 4),
    'month', to_char(this_month, 'YYYY-MM-DD'),
    'questions', coalesce(u.questions, 0));
end $$;

revoke execute on function public.chat_gate(uuid) from public, anon;
grant execute on function public.chat_gate(uuid) to authenticated;
