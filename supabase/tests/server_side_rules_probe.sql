-- Teste da migração 0042 (regras no banco: push, registro de refeição, início do protocolo).
-- Rode DEPOIS da 0042, no SQL Editor (papel postgres). Precisa de pelo menos uma conta com plano
-- próprio (linha em students com trainer_id = profile_id).
-- Tudo é desfeito: o bloco termina com um erro de propósito, que reverte o que foi criado.
-- O resultado aparece na mensagem "TESTE CONCLUIDO (tudo revertido)". Cada item deve dizer "ok".
-- O aceite dos Termos (parte 4) é conferido pelo cadastro de verdade, não aqui.

do $$
declare
  v_user uuid;
  v_student uuid;
  v_today date := public.today_br();
  v_p_on uuid;
  v_p_off uuid;
  v_m_on uuid;
  v_m_off uuid;
  v_ok boolean;
  v_out text := '';
  v_key text := repeat('A', 30);
begin
  select s.id, s.profile_id into v_student, v_user
    from public.students s where s.trainer_id = s.profile_id limit 1;
  if v_student is null then
    raise exception 'Nenhuma conta com plano próprio para o teste.';
  end if;

  -- Dados de teste (como postgres, sem sessão: a trava do início não se aplica). Só um protocolo
  -- ativo por tipo é permitido: o de dieta atual é desativado aqui (o fim do teste desfaz tudo).
  update public.protocols set is_active = false
    where student_id = v_student and type = 'diet' and is_active;
  insert into public.protocols (student_id, type, start_date, end_date, is_active, created_by)
    values (v_student, 'diet', v_today, v_today + 30, true, v_user) returning id into v_p_on;
  insert into public.protocols (student_id, type, start_date, end_date, is_active, created_by)
    values (v_student, 'diet', v_today - 10, v_today + 30, false, v_user) returning id into v_p_off;
  insert into public.meals (protocol_id, name) values (v_p_on, 'gbrev teste ativo') returning id into v_m_on;
  insert into public.meals (protocol_id, name) values (v_p_off, 'gbrev teste inativo') returning id into v_m_off;

  -- 1. Função de regra do registro de refeição
  v_out := v_out || format(E'\n1a. hoje, protocolo ativo: %s',
    case when public.meal_log_allowed(v_m_on, v_today) then 'ok' else 'FALHOU' end);
  v_out := v_out || format(E'\n1b. antes do início do protocolo recusado: %s',
    case when not public.meal_log_allowed(v_m_on, v_today - 1) then 'ok' else 'FALHOU' end);
  v_out := v_out || format(E'\n1c. amanhã recusado: %s',
    case when not public.meal_log_allowed(v_m_on, v_today + 1) then 'ok' else 'FALHOU' end);
  v_out := v_out || format(E'\n1d. protocolo inativo recusado: %s',
    case when not public.meal_log_allowed(v_m_off, v_today) then 'ok' else 'FALHOU' end);
  update public.protocols set start_date = v_today - 10 where id = v_p_on;
  v_out := v_out || format(E'\n1e. 3 dias atrás aceito: %s',
    case when public.meal_log_allowed(v_m_on, v_today - 3) then 'ok' else 'FALHOU' end);
  v_out := v_out || format(E'\n1f. 4 dias atrás recusado: %s',
    case when not public.meal_log_allowed(v_m_on, v_today - 4) then 'ok' else 'FALHOU' end);

  -- 2. Trava do início do protocolo, com a sessão da pessoa (auth.uid() presente)
  perform set_config('request.jwt.claims',
    json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  begin
    insert into public.protocols (student_id, type, start_date, end_date, is_active, created_by)
      values (v_student, 'workout', v_today - 10, v_today + 30, false, v_user);
    v_ok := false;
  exception when others then
    v_ok := sqlerrm = 'invalid_start_date';
  end;
  v_out := v_out || format(E'\n2a. início 10 dias atrás recusado: %s', case when v_ok then 'ok' else 'FALHOU' end);
  begin
    insert into public.protocols (student_id, type, start_date, end_date, is_active, created_by)
      values (v_student, 'workout', v_today, v_today + 30, false, v_user);
    v_ok := true;
  exception when others then
    v_ok := false;
  end;
  v_out := v_out || format(E'\n2b. início hoje aceito: %s', case when v_ok then 'ok' else 'FALHOU' end);

  -- 3. Como a pessoa (papel authenticated): políticas de meal_logs e inscrição de push
  set local role authenticated;
  begin
    insert into public.meal_logs (meal_id, log_date, done, created_by) values (v_m_on, v_today, true, v_user);
    v_ok := true;
  exception when others then
    v_ok := false;
  end;
  v_out := v_out || format(E'\n3a. marcar hoje aceito: %s', case when v_ok then 'ok' else 'FALHOU' end);
  begin
    insert into public.meal_logs (meal_id, log_date, done, created_by) values (v_m_on, v_today - 4, true, v_user);
    v_ok := false;
  exception when others then
    v_ok := true;
  end;
  v_out := v_out || format(E'\n3b. marcar 4 dias atrás recusado: %s', case when v_ok then 'ok' else 'FALHOU' end);
  begin
    insert into public.meal_logs (meal_id, log_date, done, created_by) values (v_m_off, v_today, true, v_user);
    v_ok := false;
  exception when others then
    v_ok := true;
  end;
  v_out := v_out || format(E'\n3c. marcar em protocolo inativo recusado: %s', case when v_ok then 'ok' else 'FALHOU' end);
  begin
    perform public.register_push_subscription('https://127.0.0.1:4000/gbrev-coletor', v_key, v_key);
    v_ok := false;
  exception when others then
    v_ok := sqlerrm = 'invalid_push_endpoint';
  end;
  v_out := v_out || format(E'\n3d. push para endereço local recusado: %s', case when v_ok then 'ok' else 'FALHOU' end);
  begin
    perform public.register_push_subscription('https://fcm.googleapis.com/fcm/send/gbrev-teste-0042', v_key, v_key);
    v_ok := true;
  exception when others then
    v_ok := false;
  end;
  v_out := v_out || format(E'\n3e. push para o servidor do Google aceito: %s', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  raise exception 'TESTE CONCLUIDO (tudo revertido):%', v_out;
end $$;
