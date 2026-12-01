-- Baywise 1.2.25: only Baywise sets up a new firm.
--
-- Run once in the Supabase SQL editor. Safe to run again. It reads, changes
-- and removes no data: it takes away one permission.
--
-- What it does. The function create_workspace() makes a new, empty firm owned
-- by whoever calls it. The app has never called it for a person who is in no
-- firm (such a person is told to ask their administrator), but the database
-- allowed any signed-in account to call it directly. With the sign-in screen
-- of 1.2.24 in front of the app, that was a way for someone with an account
-- and no firm to make an empty firm of their own and get in. It gave no
-- access to any other firm's data. Found in the end-to-end review of v1.2
-- (docs/review-1.2/REVIEW.md, D1).
--
-- After this script a new firm is created by Baywise for a new client, from
-- the SQL editor, where the function still runs. The same change is made in
-- supabase/setup.sql for a database set up from scratch.

revoke execute on function public.create_workspace(text, jsonb) from authenticated;
