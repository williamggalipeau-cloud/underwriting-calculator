-- 1.3.3.1 (the user, 12/3: "Yes, one script"): who else is on the same asset or portfolio.
--
-- The app shows a badge when a colleague of your firm has the same asset or portfolio open. Each person's browser
-- tells the firm's channel who they are and which page they are on; nothing is written to a table, and a person's
-- line is gone when they close the page.
--
-- This script lets a signed-in person join the channel of a firm ONLY if they belong to that firm. Without it the
-- channel refuses everyone and the badge stays hidden. Safe to run more than once. Run it in Supabase: SQL Editor.

-- The firm a channel name belongs to ("presence-firm-<the firm's id>"); null for any other name.
create or replace function public.presence_ws(topic text)
returns uuid language plpgsql immutable set search_path = public as $$
begin
  if topic is null or left(topic, 14) <> 'presence-firm-' then return null; end if;
  return substring(topic from 15)::uuid;
exception when others then
  return null;
end $$;
revoke all on function public.presence_ws(text) from public;
grant execute on function public.presence_ws(text) to authenticated;

-- Supabase checks these two policies when a person joins a private channel: the first to receive who is there, the
-- second to say where they are themselves. Both: only presence, only a firm's own channel, only that firm's people.
drop policy if exists "firm presence: see who is there" on realtime.messages;
create policy "firm presence: see who is there" on realtime.messages
  for select to authenticated
  using (
    realtime.messages.extension = 'presence'
    and public.ws_can(public.presence_ws((select realtime.topic())), array['owner', 'editor', 'viewer'])
  );

drop policy if exists "firm presence: say where I am" on realtime.messages;
create policy "firm presence: say where I am" on realtime.messages
  for insert to authenticated
  with check (
    realtime.messages.extension = 'presence'
    and public.ws_can(public.presence_ws((select realtime.topic())), array['owner', 'editor', 'viewer'])
  );
