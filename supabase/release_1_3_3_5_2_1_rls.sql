-- 1.3.3.5.2.1: Supabase performance advisories (12/4) on the chat tables' row rules.
--
-- Why: each rule called auth.uid() or auth.jwt() once per row read. Wrapped in (select ...), the database works it out
-- once per query. Who can see or change what is exactly the same as before; only the speed changes.
--
-- Run it once in the Supabase SQL editor. Safe to run more than once.

alter policy chat_threads_select on public.chat_threads
  using ((user_id = (select auth.uid())) and (public.ws_role(workspace_id) is not null));

alter policy chat_threads_insert on public.chat_threads
  with check ((user_id = (select auth.uid())) and (public.ws_role(workspace_id) is not null));

alter policy chat_threads_update on public.chat_threads
  using ((user_id = (select auth.uid())) and (public.ws_role(workspace_id) is not null))
  with check ((user_id = (select auth.uid())) and (public.ws_role(workspace_id) is not null));

alter policy chat_threads_delete on public.chat_threads
  using (user_id = (select auth.uid()));

alter policy chat_access_select on public.chat_access
  using (public.ws_can(workspace_id, array['owner']) or ((public.ws_role(workspace_id) is not null) and (email = lower((select auth.jwt()) ->> 'email'))));

-- The second advisory: deal_documents.lease_id points at a lease with no index behind it, so removing or changing a
-- lease makes the database read the whole documents table. The index makes that a look-up.
create index if not exists deal_documents_lease_id_idx on public.deal_documents (lease_id);
