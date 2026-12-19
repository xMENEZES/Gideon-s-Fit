-- Teste da migração 0043 (transações do time e inatividade da sessão no servidor).
-- Rode DEPOIS da 0043, no SQL Editor (papel postgres). Precisa de pelo menos um profissional
-- (role trainer) e um Usuário Padrão (role standard) que não seja aluno de ninguém.
-- Tudo é desfeito: o bloco termina com um erro de propósito. O resultado aparece na mensagem
-- "TESTE CONCLUIDO (tudo revertido)". Cada item deve dizer "ok".

do $$
declare
  v_trainer uuid;
  v_user uuid;
  v_req uuid;
  v_req2 uuid;
  v_student uuid;
  v_result text;
  v_count integer;
  v_ok boolean;
  v_sid uuid := gen_random_uuid();
  v_out text := '';
begin
  select id into v_trainer from public.profiles where role = 'trainer' and onboarded limit 1;
  select p.id into v_user from public.profiles p
   where p.role = 'standard'
     and not exists (select 1 from public.students s where s.profile_id = p.id and s.trainer_id <> p.id)
   limit 1;
  if v_trainer is null or v_user is null then
    raise exception 'Faltam contas para o teste (um profissional e um Usuário Padrão).';
  end if;

  -- 1. Aprovar entrada no time: tudo de uma vez
  delete from public.team_join_requests where user_id = v_user and status = 'pending';
  insert into public.team_join_requests (trainer_id, user_id) values (v_trainer, v_user) returning id into v_req;
  v_result := public.approve_join_request(v_req, gen_random_uuid(), true, true);
  v_out := v_out || format(E'\n1a. pedido de outro profissional = not_found: %s',
    case when v_result = 'not_found' then 'ok' else 'FALHOU (' || v_result || ')' end);
  v_result := public.approve_join_request(v_req, v_trainer, true, false);
  select id into v_student from public.students where profile_id = v_user and trainer_id = v_trainer;
  v_out := v_out || format(E'\n1b. aprovado, vínculo criado, papel aluno, pedido aprovado: %s',
    case when v_result = 'approved' and v_student is not null
          and (select role from public.profiles where id = v_user) = 'student'
          and (select status from public.team_join_requests where id = v_req) = 'approved'
         then 'ok' else 'FALHOU' end);
  v_result := public.approve_join_request(v_req, v_trainer, true, true);
  v_out := v_out || format(E'\n1c. aprovar de novo = not_found: %s',
    case when v_result = 'not_found' then 'ok' else 'FALHOU (' || v_result || ')' end);

  -- 2. Remover aluno (profissional)
  v_ok := public.remove_student(v_student, gen_random_uuid());
  v_out := v_out || format(E'\n2a. remover aluno de outro profissional recusado: %s',
    case when not v_ok and exists (select 1 from public.students where id = v_student) then 'ok' else 'FALHOU' end);
  v_ok := public.remove_student(v_student, v_trainer);
  v_out := v_out || format(E'\n2b. aluno removido e de volta a Usuário Padrão: %s',
    case when v_ok and not exists (select 1 from public.students where id = v_student)
          and (select role from public.profiles where id = v_user) = 'standard' then 'ok' else 'FALHOU' end);

  -- 3. Sair do time (aluno)
  insert into public.team_join_requests (trainer_id, user_id) values (v_trainer, v_user) returning id into v_req2;
  perform public.approve_join_request(v_req2, v_trainer, true, true);
  v_ok := public.leave_team(v_user);
  v_out := v_out || format(E'\n3a. saiu do time e voltou a Usuário Padrão: %s',
    case when v_ok and (select role from public.profiles where id = v_user) = 'standard'
          and not exists (select 1 from public.students where profile_id = v_user and trainer_id = v_trainer)
         then 'ok' else 'FALHOU' end);
  v_ok := public.leave_team(v_user);
  v_out := v_out || format(E'\n3b. sair sem estar em time = false: %s', case when not v_ok then 'ok' else 'FALHOU' end);

  -- 4. Desvincular o time inteiro
  insert into public.team_join_requests (trainer_id, user_id) values (v_trainer, v_user) returning id into v_req2;
  perform public.approve_join_request(v_req2, v_trainer, true, true);
  -- A chamada fica numa instrução própria: na mesma instrução, a conferência não enxergaria a mudança.
  v_count := public.detach_team(v_trainer);
  v_out := v_out || format(E'\n4. detach_team desvincula e devolve o papel: %s',
    case when v_count >= 1
          and (select role from public.profiles where id = v_user) = 'standard'
          and not exists (select 1 from public.students where trainer_id = v_trainer and profile_id <> v_trainer)
         then 'ok' else 'FALHOU' end);

  -- 5. Atividade da sessão
  insert into auth.sessions (id, user_id, created_at, updated_at) values (v_sid, v_user, now(), now());
  v_out := v_out || format(E'\n5a. sessão de outra pessoa = unknown: %s',
    case when public.touch_session_activity(v_sid, v_trainer) = 'unknown' then 'ok' else 'FALHOU' end);
  v_result := public.touch_session_activity(v_sid, v_user);
  v_out := v_out || format(E'\n5b. primeiro uso = ok e registrado: %s',
    case when v_result = 'ok'
          and exists (select 1 from public.session_activity where session_id = v_sid) then 'ok' else 'FALHOU' end);
  update public.session_activity set last_seen = now() - interval '31 days' where session_id = v_sid;
  v_out := v_out || format(E'\n5c. 31 dias sem uso = inactive (e não renova): %s',
    case when public.touch_session_activity(v_sid, v_user) = 'inactive'
          and (select last_seen from public.session_activity where session_id = v_sid) < now() - interval '30 days'
         then 'ok' else 'FALHOU' end);

  perform set_config('request.jwt.claims',
    json_build_object('sub', v_user, 'role', 'authenticated', 'session_id', v_sid)::text, true);
  begin
    perform public.check_session();
    v_ok := false;
  exception when others then
    v_ok := sqlerrm like '%session_expired%';
  end;
  v_out := v_out || format(E'\n5d. check_session recusa sessão parada há 31 dias: %s', case when v_ok then 'ok' else 'FALHOU' end);

  update public.session_activity set last_seen = now() - interval '29 days' where session_id = v_sid;
  begin
    perform public.check_session();
    v_ok := true;
  exception when others then
    v_ok := false;
  end;
  v_out := v_out || format(E'\n5e. check_session aceita sessão usada há 29 dias: %s', case when v_ok then 'ok' else 'FALHOU' end);

  delete from public.session_activity where session_id = v_sid;
  begin
    perform public.check_session();
    v_ok := true;
  exception when others then
    v_ok := false;
  end;
  v_out := v_out || format(E'\n5f. sessão sem registro continua valendo: %s', case when v_ok then 'ok' else 'FALHOU' end);

  raise exception 'TESTE CONCLUIDO (tudo revertido):%', v_out;
end $$;
