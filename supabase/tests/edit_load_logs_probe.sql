-- Teste da migração 0040 (editar e apagar registro de carga).
-- Rode DEPOIS da 0040, no SQL Editor (papel postgres). Precisa de um aluno de time com um exercício
-- de musculação no protocolo dele (o profissional do time e outro aluno também são usados).
-- Tudo é desfeito: o bloco termina com um erro de propósito, que reverte qualquer linha criada.
-- O resultado aparece na mensagem "TESTE CONCLUIDO (tudo revertido)". Cada item deve dizer "ok".
-- Cada pessoa é "vestida" pelo mesmo método do rls_isolation_probe.sql.

do $$
declare
  v_stu uuid;        -- aluno de time (dono dos registros)
  v_stu_row uuid;    -- linha dele em students
  v_trainer uuid;    -- profissional do time
  v_other uuid;      -- outra pessoa qualquer
  v_ex uuid;         -- exercício de musculação do aluno
  v_cardio uuid;     -- exercício de cardio do aluno (se houver)
  v_log uuid;
  v_log2 uuid;
  v_day date := date '2000-03-01';
  v_n int;
  v_m int;
  v_ok boolean;
  v_num numeric;
  v_out text := '';
begin
  select s.profile_id, s.id, s.trainer_id, e.id into v_stu, v_stu_row, v_trainer, v_ex
    from public.students s
    join public.protocols p on p.student_id = s.id
    join public.workout_days d on d.protocol_id = p.id
    join public.exercises e on e.workout_day_id = d.id and e.kind = 'strength'
    where s.trainer_id <> s.profile_id
    order by s.id limit 1;
  if v_ex is null then raise exception 'sem aluno de time com exercicio de musculacao para testar'; end if;

  select e.id into v_cardio
    from public.protocols p
    join public.workout_days d on d.protocol_id = p.id
    join public.exercises e on e.workout_day_id = d.id and e.kind = 'cardio'
    where p.student_id = v_stu_row limit 1;

  select id into v_other from public.profiles where id not in (v_stu, v_trainer) limit 1;

  -- Registros de teste numa data antiga (como postgres; a regra de "só hoje" vale para o insert do app).
  insert into public.exercise_load_logs (exercise_id, weight_kg, reps_done, sets_done, logged_at, created_by)
    values (v_ex, 20, 10, 3, v_day, v_stu) returning id into v_log;
  insert into public.exercise_load_logs (exercise_id, weight_kg, reps_done, logged_at, created_by)
    values (v_ex, 25, 8, v_day, v_stu) returning id into v_log2;

  -- 1) O dono edita carga, repetições, séries e equipamento.
  perform set_config('request.jwt.claims', json_build_object('sub', v_stu, 'role', 'authenticated')::text, true);
  set local role authenticated;
  update public.exercise_load_logs
    set weight_kg = 22.5, weight_text = null, reps_done = 12, reps_text = null, sets_done = 4, equipment = 'barra'
    where id = v_log;
  get diagnostics v_n = row_count;
  select weight_kg into v_num from public.exercise_load_logs where id = v_log;
  v_out := v_out || format('dono edita os valores: %s | ', case when v_n = 1 and v_num = 22.5 then 'ok' else 'FALHOU' end);

  -- 2) Conjugado continua valendo na edição.
  update public.exercise_load_logs set weight_kg = 10, weight_text = '10 + 15' where id = v_log;
  get diagnostics v_n = row_count;
  v_out := v_out || format('edita conjugado: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);

  -- 3) A data, o exercício e o autor não mudam.
  begin
    update public.exercise_load_logs set logged_at = v_day + 1 where id = v_log; v_ok := false;
  exception when insufficient_privilege then v_ok := true; end;
  v_out := v_out || format('recusa mudar a data: %s | ', case when v_ok then 'ok' else 'FALHOU' end);
  begin
    update public.exercise_load_logs set created_by = v_trainer where id = v_log; v_ok := false;
  exception when insufficient_privilege then v_ok := true; end;
  v_out := v_out || format('recusa mudar o autor: %s | ', case when v_ok then 'ok' else 'FALHOU' end);

  -- 4) As regras de formato continuam valendo na edição.
  begin
    update public.exercise_load_logs set sets_done = 0 where id = v_log; v_ok := false;
  exception when check_violation then v_ok := true; end;
  v_out := v_out || format('recusa 0 series na edicao: %s | ', case when v_ok then 'ok' else 'FALHOU' end);
  begin
    update public.exercise_load_logs set weight_kg = null, duration_minutes = 30 where id = v_log; v_ok := false;
  exception when others then v_ok := (sqlerrm like 'log_kind_mismatch%'); end;
  v_out := v_out || format('recusa virar cardio na edicao: %s | ', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  -- 5) O profissional só lê: não edita nem apaga o registro do aluno.
  perform set_config('request.jwt.claims', json_build_object('sub', v_trainer, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.exercise_load_logs where id = v_log;
  v_out := v_out || format('profissional ve o registro: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);
  update public.exercise_load_logs set weight_kg = 99 where id = v_log;
  get diagnostics v_n = row_count;
  v_out := v_out || format('profissional nao edita: %s | ', case when v_n = 0 then 'ok' else 'FALHOU' end);
  delete from public.exercise_load_logs where id = v_log;
  get diagnostics v_n = row_count;
  v_out := v_out || format('profissional nao apaga: %s | ', case when v_n = 0 then 'ok' else 'FALHOU' end);
  reset role;

  -- 6) Outra pessoa não edita nem apaga.
  if v_other is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', v_other, 'role', 'authenticated')::text, true);
    set local role authenticated;
    update public.exercise_load_logs set weight_kg = 99 where id = v_log;
    get diagnostics v_n = row_count;
    delete from public.exercise_load_logs where id = v_log2;
    get diagnostics v_m = row_count;
    v_out := v_out || format('outra pessoa nao edita nem apaga: %s | ', case when v_n = 0 and v_m = 0 then 'ok' else 'FALHOU' end);
    reset role;
  end if;

  -- 7) Apagar: o dono apaga e o resultado do dia é recalculado.
  perform set_config('request.jwt.claims', json_build_object('sub', v_stu, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.exercise_load_logs where id = v_log2;
  get diagnostics v_n = row_count;
  v_out := v_out || format('dono apaga o proprio registro: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);
  reset role;

  -- Força o dia como "feito" e apaga o último registro dele: o recálculo deve desmarcar.
  insert into public.daily_scores (student_id, score_date, workout_done, diet_done)
    values (v_stu_row, v_day, true, false)
    on conflict (student_id, score_date) do update set workout_done = true;
  perform set_config('request.jwt.claims', json_build_object('sub', v_stu, 'role', 'authenticated')::text, true);
  set local role authenticated;
  delete from public.exercise_load_logs where id = v_log;
  reset role;
  select count(*) into v_n from public.daily_scores where student_id = v_stu_row and score_date = v_day and workout_done;
  v_out := v_out || format('apagar recalcula o dia: %s | ', case when v_n = 0 then 'ok' else 'FALHOU' end);

  -- 8) Cardio: o dono edita minutos/km, mas não coloca carga.
  if v_cardio is not null then
    insert into public.exercise_load_logs (exercise_id, duration_minutes, logged_at, created_by)
      values (v_cardio, 20, v_day, v_stu) returning id into v_log;
    perform set_config('request.jwt.claims', json_build_object('sub', v_stu, 'role', 'authenticated')::text, true);
    set local role authenticated;
    update public.exercise_load_logs set duration_minutes = 35, distance_km = 5 where id = v_log;
    get diagnostics v_n = row_count;
    v_out := v_out || format('edita cardio: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);
    begin
      update public.exercise_load_logs set weight_kg = 20 where id = v_log; v_ok := false;
    exception when others then v_ok := (sqlerrm like 'log_kind_mismatch%' or sqlstate = '23514'); end;
    v_out := v_out || format('recusa carga no cardio: %s | ', case when v_ok then 'ok' else 'FALHOU' end);
    reset role;
  end if;

  -- 9) Sem login (anon) nada passa.
  set local role anon;
  begin
    update public.exercise_load_logs set weight_kg = 1 where id = v_log; v_ok := false;
  exception when insufficient_privilege then v_ok := true; end;
  v_out := v_out || format('anon sem permissao: %s', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  raise exception 'TESTE CONCLUIDO (tudo revertido): %', v_out;
end $$;
