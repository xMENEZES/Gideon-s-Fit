-- Excluir a própria conta voltava "Não foi possível excluir a conta" para quem já tinha treino,
-- dieta ou registros: o banco recusava apagar o perfil com
--   update or delete on table "profiles" violates foreign key constraint "protocols_created_by_fkey".
--
-- Por quê: três tabelas guardam quem criou o registro (`created_by` -> profiles, sem ação na
-- exclusão): protocols, exercise_load_logs e meal_logs. Ao apagar o usuário, o perfil cai em
-- cascata e, com ele, o plano (students), os protocolos e os registros. Mas a conferência dessas três
-- ligações acontecia no meio da cascata, antes de os registros serem apagados, e a exclusão inteira
-- era recusada.
--
-- Correção: a conferência dessas três ligações passa para o FIM da transação (DEFERRABLE INITIALLY
-- DEFERRED), quando a cascata já apagou tudo o que era da pessoa. A regra continua a mesma: se ainda
-- existir um registro criado por ela em dados de OUTRA pessoa, a exclusão é recusada (nada de
-- terceiros é apagado por engano). Profissional: o time é desvinculado antes (detach_team, 0043),
-- e o que ele montou para os alunos sai junto.
--
-- Não muda tabela nem coluna; o código atual da main continua funcionando.
-- Reversão: 0045_rollback.sql. Teste: supabase/tests/account_delete_probe.sql.

do $$
declare
  r record;
  n int := 0;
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
    execute format('alter table %s alter constraint %I deferrable initially deferred', r.tbl, r.conname);
    n := n + 1;
  end loop;
  if n <> 3 then
    raise exception 'esperava 3 ligacoes created_by (protocols, exercise_load_logs, meal_logs), achei %', n;
  end if;
end $$;
