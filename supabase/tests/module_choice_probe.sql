-- Teste da migração 0039 (escolha de telas e plano próprio do profissional).
-- Rode DEPOIS da 0039, no SQL Editor (papel postgres). Precisa de um profissional com pelo menos um
-- aluno de time (role student).
-- Tudo é desfeito: o bloco termina com um erro de propósito, que reverte qualquer linha criada.
-- O resultado aparece na mensagem "TESTE CONCLUIDO (tudo revertido)". Cada item deve dizer "ok".
-- Cada pessoa é "vestida" pelo mesmo método do rls_isolation_probe.sql.

do $$
declare
  v_trainer uuid;     -- profissional
  v_own uuid;         -- linha do plano próprio do profissional em students
  v_stu uuid;         -- aluno de time desse profissional
  v_stu_row uuid;
  v_ok boolean;
  v_n int;
  v_id uuid;
  v_out text := '';
  v_valid text := '[
    {"name":"A - Corpo inteiro","exercises":[
      {"kind":"strength","name":"Agachamento livre (peso do corpo)","sets":3,"reps":"10-12"},
      {"kind":"cardio","name":"Caminhada","targetMinutes":20}]}
  ]';
begin
  select s.trainer_id, s.profile_id, s.id into v_trainer, v_stu, v_stu_row
    from public.students s
    join public.profiles pt on pt.id = s.trainer_id and pt.role = 'trainer'
    join public.profiles ps on ps.id = s.profile_id and ps.role = 'student'
    where s.trainer_id <> s.profile_id
    order by s.id limit 1;
  if v_trainer is null then raise exception 'sem profissional com aluno de time para testar'; end if;

  -- 1) A coluna nova: obrigatória e começa como "ainda não escolheu".
  select count(*) into v_n from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name = 'modules_chosen'
      and is_nullable = 'NO' and column_default = 'false';
  v_out := v_out || format('coluna modules_chosen obrigatoria e falsa por padrao: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);

  -- 2) O usuário não altera a própria marca pelo navegador (só o servidor).
  perform set_config('request.jwt.claims', json_build_object('sub', v_stu, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    update public.profiles set modules_chosen = false where id = v_stu; v_ok := false;
  exception when insufficient_privilege then v_ok := true; end;
  v_out := v_out || format('usuario nao altera modules_chosen: %s | ', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  -- 3) Plano próprio do profissional (criado como o servidor cria: trainer_id = profile_id).
  select id into v_own from public.students where trainer_id = v_trainer and profile_id = v_trainer;
  if v_own is null then
    insert into public.students (trainer_id, profile_id, email, has_workout, has_diet)
      select v_trainer, v_trainer, p.email, true, false from public.profiles p where p.id = v_trainer
      returning id into v_own;
  end if;
  v_out := v_out || format('plano proprio do profissional criado (sem contar na cota): %s | ', case when v_own is not null then 'ok' else 'FALHOU' end);

  -- 4) O profissional gera treino no plano próprio.
  perform set_config('request.jwt.claims', json_build_object('sub', v_trainer, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    select public.create_generated_workout(v_own, current_date, current_date + 56, null, v_valid::jsonb) into v_id;
    v_ok := v_id is not null;
  exception when others then v_ok := false; end;
  v_out := v_out || format('profissional gera treino no plano proprio: %s | ', case when v_ok then 'ok' else 'FALHOU' end);

  -- 5) ...mas não no plano de um aluno do time dele.
  begin
    perform public.create_generated_workout(v_stu_row, current_date, current_date + 56, null, v_valid::jsonb); v_ok := false;
  exception when others then v_ok := (sqlerrm = 'generated_workout_student'); end;
  v_out := v_out || format('profissional nao gera no plano do aluno: %s | ', case when v_ok then 'ok' else 'FALHOU' end);

  -- 6) O profissional enxerga e edita a escolha de telas do plano próprio.
  update public.students set has_diet = true where id = v_own;
  get diagnostics v_n = row_count;
  v_out := v_out || format('profissional liga a dieta do plano proprio: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);
  reset role;

  -- 7) O aluno de time não enxerga o plano próprio do profissional.
  perform set_config('request.jwt.claims', json_build_object('sub', v_stu, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.students where id = v_own;
  v_out := v_out || format('aluno nao ve o plano proprio do profissional: %s | ', case when v_n = 0 then 'ok' else 'FALHOU' end);
  select count(*) into v_n from public.protocols where student_id = v_own;
  v_out := v_out || format('aluno nao ve os protocolos do plano proprio do profissional: %s | ', case when v_n = 0 then 'ok' else 'FALHOU' end);

  -- 8) Aluno de time continua sem usar o gerador.
  begin
    perform public.create_generated_workout(v_stu_row, current_date, current_date + 56, null, v_valid::jsonb); v_ok := false;
  exception when others then v_ok := (sqlerrm = 'generated_workout_forbidden'); end;
  v_out := v_out || format('aluno de time continua recusado no gerador: %s', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  raise exception 'TESTE CONCLUIDO (tudo revertido): %', v_out;
end $$;
