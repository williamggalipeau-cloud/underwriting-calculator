-- 1.3.3.5.2.1: a refused save is never retried by the API layer.
--
-- Why (12/4): save_records refused a stale save with error code 40001 ("serialization failure"). Supabase's API layer
-- (PostgREST) retries any request that fails with that code, without end. One save sent at 1:30am Pacific on 12/3 was
-- retried about 129 times a second for 28 hours, held the database near 100% CPU, and moved to another connection when
-- its own was closed.
--
-- What this does: the two functions that refuse a stale save (save_records and the older save_workspace) use code PT409
-- instead. The API layer answers that with HTTP 409 (conflict) once and does not retry. The message is unchanged
-- ("conflict: kind/key is at version n"), and the app recognises a conflict by that message, so the app's reload and
-- merge of a conflicting save work as before. Grants are kept (the functions are replaced in place).
--
-- Run it once in the Supabase SQL editor. Safe to run more than once.

do $$
declare
  f regprocedure;
  d text;
begin
  foreach f in array array['public.save_records(uuid,jsonb,jsonb)', 'public.save_workspace(uuid,integer,jsonb,jsonb,text)']::regprocedure[] loop
    d := pg_get_functiondef(f);
    if position('''40001''' in d) > 0 then
      execute replace(d, 'errcode = ''40001''', 'errcode = ''PT409''');
    end if;
  end loop;
end
$$;

-- Check: both counts are 0.
select p.oid::regprocedure::text as function, (length(p.prosrc) - length(replace(p.prosrc, '40001', ''))) / 5 as still_40001
from pg_proc p join pg_namespace s on s.oid = p.pronamespace
where s.nspname = 'public' and p.proname in ('save_records', 'save_workspace');
