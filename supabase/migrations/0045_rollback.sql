-- Reverte a 0045: as ligações created_by voltam a ser conferidas na hora (e a exclusão de conta com
-- dados volta a ser recusada).
do $$
declare
  r record;
begin
  for r in
    select c.conname, c.conrelid::regclass as tbl
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'f'
      and c.confrelid = 'public.profiles'::regclass
      and a.attname = 'created_by'
      and c.conrelid in ('public.protocols'::regclass, 'public.exercise_load_logs'::regclass, 'public.meal_logs'::regclass)
  loop
    execute format('alter table %s alter constraint %I not deferrable', r.tbl, r.conname);
  end loop;
end $$;
