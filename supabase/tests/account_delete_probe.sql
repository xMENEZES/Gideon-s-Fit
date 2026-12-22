-- Teste da migração 0045 (excluir a própria conta com treino, dieta e registros).
-- Rode DEPOIS da 0045, no SQL Editor (papel postgres), no BANCO DE TESTES. Precisa de um profissional
-- com pelo menos um aluno de time e de um Usuário Padrão com plano próprio.
-- Tudo é desfeito: o bloco termina com um erro de propósito, que reverte qualquer exclusão.
-- O resultado aparece na mensagem "TESTE CONCLUIDO (tudo revertido)". Cada item deve dizer "ok".
--
-- As ligações created_by são conferidas no fim da transação; como o bloco nunca chega ao fim, cada
-- exclusão é seguida de "set constraints all immediate", que faz a conferência na hora (já depois da
-- cascata), e de "set constraints all deferred", que volta ao normal.

do $$
declare
  v_trainer uuid;
  v_stu uuid;          -- aluno de time
  v_stu_row uuid;
  v_std uuid;          -- Usuário Padrão
  v_solo uuid;
  v_extra uuid;
  v_ok boolean;
  v_n int;
  v_err text;
  v_out text := '';
begin
  -- 0) Nenhuma ligação com o perfil ou o usuário fica sem ação na exclusão e conferida na hora.
  select count(*) into v_n
  from pg_constraint c
  where c.contype = 'f'
    and c.confrelid in ('public.profiles'::regclass, 'auth.users'::regclass)
    and c.confdeltype in ('a', 'r')
    and not c.condeferred
    and c.connamespace = 'public'::regnamespace;
  v_out := v_out || format('nenhuma ligacao com o perfil conferida no meio da cascata: %s | ',
    case when v_n = 0 then 'ok' else 'FALHOU (' || v_n || ')' end);

  select s.trainer_id, s.profile_id, s.id into v_trainer, v_stu, v_stu_row
    from public.students s join public.profiles p on p.id = s.profile_id
    where s.trainer_id <> s.profile_id and p.role = 'student' order by s.id limit 1;
  if v_stu is null then raise exception 'sem aluno de time para testar'; end if;

  select s.profile_id, s.id into v_std, v_solo
    from public.students s join public.profiles p on p.id = s.profile_id
    where s.trainer_id = s.profile_id and p.role = 'standard'
    order by (select count(*) from public.protocols pr where pr.student_id = s.id) desc, s.id limit 1;
  if v_std is null then raise exception 'sem Usuario Padrao com plano proprio para testar'; end if;

  -- Garante dados nas três tabelas: protocolo do Usuário Padrão com um registro de carga e um de refeição.
  declare
    v_prot uuid; v_day uuid; v_ex uuid; v_dprot uuid; v_meal uuid;
  begin
    insert into public.protocols (student_id, type, start_date, end_date, created_by, is_active)
      values (v_solo, 'workout', current_date, current_date + 30, v_std, false) returning id into v_prot;
    insert into public.workout_days (protocol_id, name) values (v_prot, 'Teste exclusao') returning id into v_day;
    insert into public.exercises (workout_day_id, name, kind, sets, reps) values (v_day, 'Supino teste', 'strength', 3, '10')
      returning id into v_ex;
    insert into public.exercise_load_logs (exercise_id, logged_at, weight_kg, created_by)
      values (v_ex, current_date, 20, v_std);
    insert into public.protocols (student_id, type, start_date, end_date, created_by, is_active)
      values (v_solo, 'diet', current_date, current_date + 30, v_std, false) returning id into v_dprot;
    insert into public.meals (protocol_id, name) values (v_dprot, 'Cafe teste') returning id into v_meal;
    insert into public.meal_logs (meal_id, log_date, done, created_by) values (v_meal, current_date, true, v_std);
  end;

  -- 1) Segurança: o profissional com um protocolo criado por ele no plano de OUTRA pessoa (que não é
  --    do time dele) não é apagado — nada de terceiros some por engano.
  insert into public.protocols (student_id, type, start_date, end_date, created_by, is_active)
    values (v_solo, 'workout', current_date, current_date + 30, v_trainer, false) returning id into v_extra;
  begin
    perform public.detach_team(v_trainer);
    delete from auth.users where id = v_trainer;
    set constraints all immediate;
    v_ok := false;
  exception when others then
    v_ok := sqlerrm like '%created_by%';
    v_err := sqlerrm;
  end;
  set constraints all deferred;
  v_out := v_out || format('recusa apagar quem criou dados de outra pessoa: %s | ', case when v_ok then 'ok' else 'FALHOU (' || coalesce(v_err, 'apagou') || ')' end);
  delete from public.protocols where id = v_extra;

  -- 2) Usuário Padrão com treino, dieta, carga e refeição registradas.
  begin
    delete from auth.users where id = v_std;
    set constraints all immediate;
    v_ok := not exists (select 1 from public.profiles where id = v_std)
      and not exists (select 1 from public.students where id = v_solo)
      and not exists (select 1 from public.protocols where student_id = v_solo)
      and not exists (select 1 from public.exercise_load_logs where created_by = v_std)
      and not exists (select 1 from public.meal_logs where created_by = v_std);
    v_err := null;
  exception when others then
    v_ok := false;
    v_err := sqlerrm;
  end;
  set constraints all deferred;
  v_out := v_out || format('Uso Pessoal com dados e registros e apagado por inteiro: %s | ', case when v_ok then 'ok' else 'FALHOU (' || coalesce(v_err, 'sobrou dado') || ')' end);

  -- 3) Aluno de time: some ele e o plano dele; o profissional continua.
  begin
    delete from auth.users where id = v_stu;
    set constraints all immediate;
    v_ok := not exists (select 1 from public.profiles where id = v_stu)
      and not exists (select 1 from public.students where id = v_stu_row)
      and exists (select 1 from public.profiles where id = v_trainer);
    v_err := null;
  exception when others then
    v_ok := false;
    v_err := sqlerrm;
  end;
  set constraints all deferred;
  v_out := v_out || format('aluno de time apagado, profissional continua: %s | ', case when v_ok then 'ok' else 'FALHOU (' || coalesce(v_err, 'sobrou dado') || ')' end);

  -- 4) Profissional: desvincula o time (como o app faz) e apaga; modelos e o que montou para os
  --    alunos saem junto; os alunos continuam, como Uso Pessoal.
  begin
    select count(*) into v_n from public.students where trainer_id = v_trainer and profile_id <> v_trainer;
    perform public.detach_team(v_trainer);
    delete from auth.users where id = v_trainer;
    set constraints all immediate;
    v_ok := not exists (select 1 from public.profiles where id = v_trainer)
      and not exists (select 1 from public.protocols where created_by = v_trainer)
      and not exists (select 1 from public.protocols where owner_trainer_id = v_trainer);
    v_err := null;
  exception when others then
    v_ok := false;
    v_err := sqlerrm;
  end;
  set constraints all deferred;
  v_out := v_out || format('profissional (time de %s) apagado com modelos e protocolos que criou: %s', v_n,
    case when v_ok then 'ok' else 'FALHOU (' || coalesce(v_err, 'sobrou dado') || ')' end);

  raise exception 'TESTE CONCLUIDO (tudo revertido): %', v_out;
end $$;
