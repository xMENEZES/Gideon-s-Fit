-- Teste da migração 0044 (importação de treino por planilha: import_workout_protocol).
-- Rode DEPOIS da 0044, no SQL Editor (papel postgres). Precisa de um profissional com pelo menos um
-- aluno de time e de um Usuário Padrão com plano próprio (um segundo profissional é opcional).
-- Tudo é desfeito: o bloco termina com um erro de propósito, que reverte qualquer linha criada.
-- O resultado aparece na mensagem "TESTE CONCLUIDO (tudo revertido)". Cada item deve dizer "ok".
-- Cada pessoa é "vestida" pelo mesmo método do rls_isolation_probe.sql.

do $$
declare
  v_trainer uuid;     -- profissional
  v_stu uuid;         -- aluno de time desse profissional
  v_stu_row uuid;
  v_other uuid;       -- outro profissional
  v_std uuid;         -- Usuário Padrão
  v_solo uuid;        -- linha do plano próprio dele
  v_old uuid;
  v_id uuid;
  v_ok boolean;
  v_n int;
  v_out text := '';
  v_labels text[];
  v_payloads text[];
  v_i int;
  v_bad int := 0;
  v_valid text := '[
    {"name":"Treino A - Peito","exercises":[
      {"kind":"strength","name":"Supino reto","sets":4,"reps":"8-12","rest_seconds":60,"recommended_load_kg":20.5,
       "target_minutes":null,"target_distance_km":null,"video_url":"https://youtu.be/x","notes":"Descer devagar","category":"Hipertrofia"},
      {"kind":"strength","name":"Crucifixo","sets":3,"reps":"12","rest_seconds":null,"recommended_load_kg":null,
       "target_minutes":null,"target_distance_km":null,"video_url":null,"notes":null},
      {"kind":"cardio","name":"Esteira","sets":null,"reps":null,"rest_seconds":null,"recommended_load_kg":null,
       "target_minutes":null,"target_distance_km":5,"video_url":null,"notes":null,"category":"Resistência"}]},
    {"name":"Treino B - Costas","exercises":[
      {"kind":"strength","name":"Puxada frontal","sets":4,"reps":"10","rest_seconds":90,"recommended_load_kg":null,
       "target_minutes":null,"target_distance_km":null,"video_url":null,"notes":null}]}
  ]';
begin
  select s.trainer_id, s.profile_id, s.id into v_trainer, v_stu, v_stu_row
    from public.students s join public.profiles p on p.id = s.profile_id
    where s.trainer_id <> s.profile_id and p.role = 'student' order by s.id limit 1;
  if v_stu is null then raise exception 'sem aluno de time para testar'; end if;

  select id into v_other from public.profiles where role = 'trainer' and id <> v_trainer limit 1;
  -- Sem um segundo profissional no banco, a "outra pessoa" do item 4 é o Usuário Padrão.

  select s.profile_id, s.id into v_std, v_solo
    from public.students s join public.profiles p on p.id = s.profile_id
    where s.trainer_id = s.profile_id and p.role = 'standard' order by s.id limit 1;
  if v_std is null then raise exception 'sem Usuario Padrao com plano proprio para testar'; end if;

  -- Estado inicial controlado (como postgres): um treino ativo e uma dieta ativa no aluno.
  update public.protocols set is_active = false where student_id = v_stu_row and is_active;
  insert into public.protocols (student_id, type, start_date, end_date, created_by)
    values (v_stu_row, 'diet', current_date, current_date + 30, v_trainer);
  insert into public.protocols (student_id, type, start_date, end_date, created_by)
    values (v_stu_row, 'workout', current_date - 10, current_date + 30, v_trainer)
    returning id into v_old;

  -- 1) Profissional importa para o aluno do time dele.
  perform set_config('request.jwt.claims', json_build_object('sub', v_trainer, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select public.import_workout_protocol(v_stu_row, current_date, current_date + 30, v_valid::jsonb) into v_id;
  v_ok := v_id is not null and exists (
    select 1 from public.protocols where id = v_id and type = 'workout' and is_active and end_date = current_date + 30);
  v_out := v_out || format('profissional grava o protocolo ativo no aluno: %s | ', case when v_ok then 'ok' else 'FALHOU' end);

  select count(*) into v_n from public.workout_days where protocol_id = v_id and sort_order in (0, 1);
  v_out := v_out || format('2 dias na ordem: %s | ', case when v_n = 2 then 'ok' else 'FALHOU (' || v_n || ')' end);

  select count(*) into v_n from public.exercises e join public.workout_days d on d.id = e.workout_day_id where d.protocol_id = v_id;
  v_out := v_out || format('4 exercicios: %s | ', case when v_n = 4 then 'ok' else 'FALHOU (' || v_n || ')' end);

  select count(*) into v_n from public.exercises e join public.workout_days d on d.id = e.workout_day_id
    where d.protocol_id = v_id and e.name = 'Supino reto' and e.sets = 4 and e.reps = '8-12' and e.rest_seconds = 60
      and e.recommended_load_kg = 20.5 and e.video_url = 'https://youtu.be/x' and e.notes = 'Descer devagar' and e.sort_order = 0
      and e.category = 'Hipertrofia';
  v_out := v_out || format('forca com todos os campos (e o tipo): %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);

  select count(*) into v_n from public.exercises e join public.workout_days d on d.id = e.workout_day_id
    where d.protocol_id = v_id and e.name = 'Crucifixo' and e.rest_seconds is null and e.recommended_load_kg is null
      and e.video_url is null and e.notes is null and e.category is null;
  v_out := v_out || format('campos opcionais em branco ficam nulos: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);

  select count(*) into v_n from public.exercises e join public.workout_days d on d.id = e.workout_day_id
    where d.protocol_id = v_id and e.kind = 'cardio' and e.target_distance_km = 5 and e.target_minutes is null
      and e.sets is null and e.reps is null and e.category = 'Resistência';
  v_out := v_out || format('cardio so com km e tipo livre: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);

  v_ok := exists (select 1 from public.protocols where id = v_old and not is_active);
  select count(*) into v_n from public.protocols where student_id = v_stu_row and type = 'workout' and is_active;
  v_out := v_out || format('treino anterior vai para o historico, so 1 ativo: %s | ', case when v_ok and v_n = 1 then 'ok' else 'FALHOU' end);
  v_ok := exists (select 1 from public.protocols where student_id = v_stu_row and type = 'diet' and is_active);
  v_out := v_out || format('dieta ativa nao e tocada: %s | ', case when v_ok then 'ok' else 'FALHOU' end);

  -- 2) Formatos inválidos (cada caso deve dar import_invalid).
  v_labels := array[
    'dias nao e lista', 'lista vazia', '15 dias', 'nome do dia curto', 'dia sem exercicios', '41 exercicios no dia',
    'tipo desconhecido', 'series 0', 'series em texto', 'sem repeticoes', 'descanso 4 s', 'descanso 3601 s',
    'carga negativa', 'carga 10000', 'cardio sem minutos nem km', 'cardio 0 km', 'cardio 1441 min',
    'video javascript', 'nome do exercicio curto', 'nota com mais de 1000', 'tipo com mais de 40', 'tipo nao e texto'
  ];
  v_payloads := array[
    '{"a":1}',
    '[]',
    (select jsonb_agg(jsonb_build_object('name', 'Dia ' || g, 'exercises',
       jsonb_build_array(jsonb_build_object('kind','strength','name','Prancha','sets',2,'reps','20 s'))))::text
     from generate_series(1, 15) g),
    '[{"name":"A","exercises":[{"kind":"strength","name":"Prancha","sets":2,"reps":"20 s"}]}]',
    '[{"name":"A - X","exercises":[]}]',
    (select jsonb_build_array(jsonb_build_object('name','A - X','exercises',
       (select jsonb_agg(jsonb_build_object('kind','strength','name','Exercicio ' || g,'sets',2,'reps','10')) from generate_series(1, 41) g)))::text),
    '[{"name":"A - X","exercises":[{"kind":"yoga","name":"Prancha","sets":2,"reps":"20 s"}]}]',
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":0,"reps":"20 s"}]}]',
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":"3","reps":"20 s"}]}]',
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":2,"reps":""}]}]',
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":2,"reps":"10","rest_seconds":4}]}]',
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":2,"reps":"10","rest_seconds":3601}]}]',
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":2,"reps":"10","recommended_load_kg":-1}]}]',
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":2,"reps":"10","recommended_load_kg":10000}]}]',
    '[{"name":"A - X","exercises":[{"kind":"cardio","name":"Caminhada"}]}]',
    '[{"name":"A - X","exercises":[{"kind":"cardio","name":"Caminhada","target_distance_km":0}]}]',
    '[{"name":"A - X","exercises":[{"kind":"cardio","name":"Caminhada","target_minutes":1441}]}]',
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":2,"reps":"10","video_url":"javascript:alert(1)"}]}]',
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"P","sets":2,"reps":"20 s"}]}]',
    (select jsonb_build_array(jsonb_build_object('name','A - X','exercises',jsonb_build_array(
       jsonb_build_object('kind','strength','name','Prancha','sets',2,'reps','20 s','notes',repeat('x',1001)))))::text),
    (select jsonb_build_array(jsonb_build_object('name','A - X','exercises',jsonb_build_array(
       jsonb_build_object('kind','strength','name','Prancha','sets',2,'reps','20 s','category',repeat('x',41)))))::text),
    '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":2,"reps":"10","category":7}]}]'
  ];
  for v_i in 1 .. array_length(v_labels, 1) loop
    begin
      perform public.import_workout_protocol(v_stu_row, current_date, current_date + 30, v_payloads[v_i]::jsonb);
      v_ok := false;
    exception when others then
      v_ok := (sqlerrm = 'import_invalid');
    end;
    if not v_ok then
      v_bad := v_bad + 1;
      v_out := v_out || format('recusa "%s": FALHOU | ', v_labels[v_i]);
    end if;
  end loop;
  v_out := v_out || format('%s formatos invalidos recusados: %s | ', array_length(v_labels, 1), case when v_bad = 0 then 'ok' else 'FALHOU' end);

  begin
    perform public.import_workout_protocol(v_stu_row, current_date, current_date - 1, v_valid::jsonb); v_ok := false;
  exception when others then v_ok := (sqlerrm = 'import_invalid'); end;
  v_out := v_out || format('termino antes do inicio recusado: %s | ', case when v_ok then 'ok' else 'FALHOU' end);

  -- 3) Tudo ou nada: o 2º dia inválido não deixa nada para trás, e o treino ativo continua o mesmo.
  begin
    perform public.import_workout_protocol(v_stu_row, current_date, current_date + 30,
      '[{"name":"A - X","exercises":[{"kind":"strength","name":"Prancha","sets":2,"reps":"20 s"}]},{"name":"B - X","exercises":[]}]'::jsonb);
    v_ok := false;
  exception when others then v_ok := true; end;
  select count(*) into v_n from public.protocols where student_id = v_stu_row and type = 'workout' and is_active and id = v_id;
  v_out := v_out || format('tudo ou nada: o treino ativo continua o mesmo: %s | ', case when v_ok and v_n = 1 then 'ok' else 'FALHOU' end);

  -- Novo protocolo duplicando o atual leva o tipo junto (start_new_protocol da 0044).
  select public.start_new_protocol(v_stu_row, 'workout', current_date + 30, true, current_date) into v_old;
  select count(*) into v_n from public.exercises e join public.workout_days d on d.id = e.workout_day_id
    where d.protocol_id = v_old and e.category in ('Hipertrofia', 'Resistência');
  v_out := v_out || format('novo protocolo duplicado copia o tipo: %s | ', case when v_n = 2 then 'ok' else 'FALHOU (' || v_n || ')' end);

  -- Plano próprio de outra pessoa: recusado.
  begin
    perform public.import_workout_protocol(v_solo, current_date, current_date + 30, v_valid::jsonb); v_ok := false;
  exception when others then v_ok := (sqlerrm = 'import_forbidden'); end;
  v_out := v_out || format('profissional recusado no plano proprio de outra pessoa: %s | ', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  -- 4) Outra pessoa (outro profissional ou, se não houver, o Usuário Padrão) não importa para
  --    aluno que não é do time dela.
  perform set_config('request.jwt.claims', json_build_object('sub', coalesce(v_other, v_std), 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.import_workout_protocol(v_stu_row, current_date, current_date + 30, v_valid::jsonb); v_ok := false;
  exception when others then v_ok := (sqlerrm = 'import_forbidden'); end;
  v_out := v_out || format('%s recusado no aluno de outro time: %s | ', case when v_other is null then 'Usuario Padrao' else 'outro profissional' end, case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  -- 5) O aluno de time não importa nem no próprio plano (quem monta é o profissional).
  perform set_config('request.jwt.claims', json_build_object('sub', v_stu, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.import_workout_protocol(v_stu_row, current_date, current_date + 30, v_valid::jsonb); v_ok := false;
  exception when others then v_ok := (sqlerrm = 'import_forbidden'); end;
  v_out := v_out || format('aluno de time recusado: %s | ', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  -- 6) O Usuário Padrão importa no plano próprio.
  perform set_config('request.jwt.claims', json_build_object('sub', v_std, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.import_workout_protocol(v_solo, current_date, current_date + 30, v_valid::jsonb) into v_id;
  v_ok := v_id is not null and exists (select 1 from public.protocols where id = v_id and student_id = v_solo and is_active);
  v_out := v_out || format('Uso Pessoal grava no plano proprio: %s | ', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  -- 7) Sem login (anon) a função nem executa.
  set local role anon;
  begin
    perform public.import_workout_protocol(v_solo, current_date, current_date + 30, v_valid::jsonb); v_ok := false;
  exception when insufficient_privilege then v_ok := true; end;
  v_out := v_out || format('anon sem permissao: %s', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  raise exception 'TESTE CONCLUIDO (tudo revertido): %', v_out;
end $$;
