-- Baywise 1.2.10: Chat.
--
-- Run once in the Supabase SQL editor, after setup.sql. Safe to run again.
-- It adds four tables and two functions. Nothing your firm already has is
-- read out, changed or removed by running it.
--
-- What it is for. Chat (the box at the top of every tab) asks Claude through
-- a small function that runs in this Supabase project (supabase/functions/chat).
-- That function holds the Anthropic key; the app never sees it. Before every
-- question the function asks this database, as the person asking:
--   - is this person in the firm, and on the firm's Chat list?
--   - has the firm's monthly limit been reached?
-- and afterwards it records what the question used. The rules live here, in
-- the database, so they hold for anyone going around the app.
--
--   chat_settings  one row per firm: the model and the monthly limit (US$).
--                  Read by the firm's people; changed by administrators.
--   chat_access    who may use Chat: one row per email. Read and changed by
--                  administrators; a person can see their own row.
--   chat_usage     what Chat has used, one row per firm per month. Read by
--                  administrators. Nobody writes to it directly: only the
--                  function below adds to it, and it can only add.
--   chat_threads   past chats. Each is private to the person who had it:
--                  nobody else, administrators included, can read it.
--
-- The monthly limit here stops Chat inside Baywise. The limit that stops
-- spending at Anthropic is the one set in the Anthropic account. Set both.

create table if not exists public.chat_settings (
  workspace_id      uuid primary key references public.workspaces(id) on delete cascade,
  model             text not null default 'claude-sonnet-5-5'
                    check (model in ('claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-opus-5-5')),
  monthly_limit_usd numeric(10,2) not null default 20 check (monthly_limit_usd >= 0 and monthly_limit_usd <= 10000),
  updated_at        timestamptz not null default now(),
  updated_by        text
);

create table if not exists public.chat_access (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  email        text not null check (email = lower(email) and position('@' in email) > 1),
  added_by     text,
  added_at     timestamptz not null default now(),
  primary key (workspace_id, email)
);

create table if not exists public.chat_usage (
  workspace_id  uuid not null references public.workspaces(id) on delete cascade,
  month         date not null,
  questions     integer not null default 0,
  requests      integer not null default 0,
  input_tokens  bigint not null default 0,
  output_tokens bigint not null default 0,
  cost_usd      numeric(14,6) not null default 0,
  updated_at    timestamptz not null default now(),
  primary key (workspace_id, month)
);

create table if not exists public.chat_threads (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id      uuid not null default auth.uid(),
  title        text not null default '',
  scope        text not null default '',
  messages     jsonb not null default '[]'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists chat_threads_mine on public.chat_threads (workspace_id, user_id, updated_at desc);

-- ── Who may read and change what ─────────────────────────────────────────────
alter table public.chat_settings enable row level security;
alter table public.chat_access enable row level security;
alter table public.chat_usage enable row level security;
alter table public.chat_threads enable row level security;

drop policy if exists chat_settings_select on public.chat_settings;
create policy chat_settings_select on public.chat_settings for select
  using (public.ws_role(workspace_id) is not null);
drop policy if exists chat_settings_insert on public.chat_settings;
create policy chat_settings_insert on public.chat_settings for insert
  with check (public.ws_can(workspace_id, array['owner']));
drop policy if exists chat_settings_update on public.chat_settings;
create policy chat_settings_update on public.chat_settings for update
  using (public.ws_can(workspace_id, array['owner'])) with check (public.ws_can(workspace_id, array['owner']));

drop policy if exists chat_access_select on public.chat_access;
create policy chat_access_select on public.chat_access for select
  using (public.ws_can(workspace_id, array['owner'])
         or (public.ws_role(workspace_id) is not null and email = lower(auth.jwt() ->> 'email')));
drop policy if exists chat_access_insert on public.chat_access;
create policy chat_access_insert on public.chat_access for insert
  with check (public.ws_can(workspace_id, array['owner']));
drop policy if exists chat_access_delete on public.chat_access;
create policy chat_access_delete on public.chat_access for delete
  using (public.ws_can(workspace_id, array['owner']));

drop policy if exists chat_usage_select on public.chat_usage;
create policy chat_usage_select on public.chat_usage for select
  using (public.ws_can(workspace_id, array['owner']));

-- A past chat belongs to one person, in one firm, and only while they are in it.
drop policy if exists chat_threads_select on public.chat_threads;
create policy chat_threads_select on public.chat_threads for select
  using (user_id = auth.uid() and public.ws_role(workspace_id) is not null);
drop policy if exists chat_threads_insert on public.chat_threads;
create policy chat_threads_insert on public.chat_threads for insert
  with check (user_id = auth.uid() and public.ws_role(workspace_id) is not null);
drop policy if exists chat_threads_update on public.chat_threads;
create policy chat_threads_update on public.chat_threads for update
  using (user_id = auth.uid() and public.ws_role(workspace_id) is not null)
  with check (user_id = auth.uid() and public.ws_role(workspace_id) is not null);
drop policy if exists chat_threads_delete on public.chat_threads;
create policy chat_threads_delete on public.chat_threads for delete
  using (user_id = auth.uid());

-- Who changed the settings, and when, is stamped by the server.
create or replace function public.chat_settings_stamp()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.jwt() ->> 'email';
  return new;
end $$;
drop trigger if exists chat_settings_stamp on public.chat_settings;
create trigger chat_settings_stamp before insert or update on public.chat_settings
  for each row execute function public.chat_settings_stamp();

create or replace function public.chat_access_stamp()
returns trigger language plpgsql set search_path = public as $$
begin
  new.email := lower(trim(new.email));
  new.added_at := now();
  new.added_by := auth.jwt() ->> 'email';
  return new;
end $$;
drop trigger if exists chat_access_stamp on public.chat_access;
create trigger chat_access_stamp before insert on public.chat_access
  for each row execute function public.chat_access_stamp();

create or replace function public.chat_threads_stamp()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.workspace_id := old.workspace_id;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;
drop trigger if exists chat_threads_stamp on public.chat_threads;
create trigger chat_threads_stamp before insert or update on public.chat_threads
  for each row execute function public.chat_threads_stamp();

-- ── May this person ask? ─────────────────────────────────────────────────────
-- Asked by the Chat function before every question, as the person asking, and
-- by the app to decide whether to show the chat box.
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

-- ── What a question used ─────────────────────────────────────────────────────
-- Called by the Chat function after each answer, as the person who asked.
-- It can only add, and it works the cost out itself from the token counts and
-- Anthropic's list prices (US$ per million tokens, as read on 12/1/2026), so a
-- caller cannot hand in a cost. An unknown model is charged at the highest
-- rate here.
create or replace function public.chat_add_usage(
  ws uuid, model text, input_tokens bigint, output_tokens bigint,
  cache_write_tokens bigint default 0, cache_read_tokens bigint default 0, new_question boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  g jsonb := public.chat_gate(ws);
  this_month date := date_trunc('month', now() at time zone 'utc')::date;
  p_in numeric; p_out numeric; p_write numeric; p_read numeric;
  prompt_tokens bigint;
  cost numeric;
  total numeric;
begin
  if coalesce(g ->> 'reason', '') in ('not_member', 'not_on_list') then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  input_tokens := greatest(coalesce(input_tokens, 0), 0);
  output_tokens := greatest(coalesce(output_tokens, 0), 0);
  cache_write_tokens := greatest(coalesce(cache_write_tokens, 0), 0);
  cache_read_tokens := greatest(coalesce(cache_read_tokens, 0), 0);
  prompt_tokens := input_tokens + cache_write_tokens + cache_read_tokens;
  if model in ('claude-sonnet-5-5', 'claude-sonnet-5') then
    p_in := 2; p_out := 10; p_write := 2.5; p_read := case when model = 'claude-sonnet-5-5' then 0.10 else 0.20 end;
  elsif model = 'claude-haiku-5-5' then
    if prompt_tokens <= 100000 then p_in := 0.10; p_out := 0.50; else p_in := 0.50; p_out := 2.50; end if;
    p_write := p_in * 1.25; p_read := p_in * 0.1;
  else -- claude-opus-5-5, and anything this script does not know
    p_in := 4; p_out := 20; p_write := 5; p_read := 0.20;
  end if;
  cost := (input_tokens * p_in + output_tokens * p_out + cache_write_tokens * p_write + cache_read_tokens * p_read) / 1000000.0;
  insert into public.chat_usage as cu (workspace_id, month, questions, requests, input_tokens, output_tokens, cost_usd)
  values (ws, this_month, case when new_question then 1 else 0 end, 1, prompt_tokens, output_tokens, cost)
  on conflict (workspace_id, month) do update set
    questions = cu.questions + excluded.questions,
    requests = cu.requests + 1,
    input_tokens = cu.input_tokens + excluded.input_tokens,
    output_tokens = cu.output_tokens + excluded.output_tokens,
    cost_usd = cu.cost_usd + excluded.cost_usd,
    updated_at = now()
  returning cu.cost_usd into total;
  return jsonb_build_object('cost', round(cost, 6), 'spent', round(total, 4), 'limit', (g ->> 'limit')::numeric);
end $$;

-- ── Permissions ──────────────────────────────────────────────────────────────
revoke all on public.chat_settings, public.chat_access, public.chat_usage, public.chat_threads from anon;
grant select, insert, update on public.chat_settings to authenticated;
grant select, insert, delete on public.chat_access to authenticated;
grant select on public.chat_usage to authenticated;
grant select, insert, update, delete on public.chat_threads to authenticated;
revoke execute on function public.chat_gate(uuid) from public, anon;
revoke execute on function public.chat_add_usage(uuid, text, bigint, bigint, bigint, bigint, boolean) from public, anon;
grant execute on function public.chat_gate(uuid) to authenticated;
grant execute on function public.chat_add_usage(uuid, text, bigint, bigint, bigint, bigint, boolean) to authenticated;
revoke execute on function public.chat_settings_stamp(), public.chat_access_stamp(), public.chat_threads_stamp() from public, anon, authenticated;
