-- Teste da migração 0046 (períodos com a tela desligada).
-- Rode DEPOIS da 0046, no SQL Editor (papel postgres), no BANCO DE TESTES. Precisa de um Usuário Padrão
-- com plano próprio e de um aluno de time.
-- Tudo é desfeito: o bloco termina com um erro de propósito. O resultado aparece na mensagem
-- "TESTE CONCLUIDO (tudo revertido)". Cada item deve dizer "ok".

do $$
declare
  v_std uuid; v_solo uuid;
  v_stu uuid; v_stu_row uuid;
  v_today date := public.today_br();
  v_ok boolean;
  v_n int;
  v_out text := '';
begin
  select s.profile_id, s.id into v_std, v_solo
    from public.students s join public.profiles p on p.id = s.profile_id
    where s.trainer_id = s.profile_id and p.role = 'standard' order by s.id limit 1;
  if v_std is null then raise exception 'sem Usuario Padrao com plano proprio para testar'; end if;
  select s.profile_id, s.id into v_stu, v_stu_row
    from public.students s join public.profiles p on p.id = s.profile_id
    where s.trainer_id <> s.profile_id and p.role = 'student' order by s.id limit 1;
  if v_stu is null then raise exception 'sem aluno de time para testar'; end if;

  -- 0) Preenchimento: toda tela desligada hoje tem um período aberto, que começa até hoje.
  select count(*) into v_n from public.students s
   where (not s.has_workout and not exists (select 1 from public.module_off_periods o where o.student_id = s.id and o.module = 'workout' and o.to_date is null))
      or (not s.has_diet and not exists (select 1 from public.module_off_periods o where o.student_id = s.id and o.module = 'diet' and o.to_date is null));
  select v_n + count(*) into v_n from public.module_off_periods where to_date is null and from_date > v_today;
  v_out := v_out || format('telas ja desligadas preenchidas: %s | ', case when v_n = 0 then 'ok' else 'FALHOU (' || v_n || ')' end);

  -- Estado controlado: Dieta ligada e sem períodos.
  update public.students set has_diet = true where id = v_solo;
  delete from public.module_off_periods where student_id = v_solo;

  -- 1) Desligar abre um período a partir de hoje.
  update public.students set has_diet = false where id = v_solo;
  select count(*) into v_n from public.module_off_periods
   where student_id = v_solo and module = 'diet' and from_date = v_today and to_date is null;
  v_out := v_out || format('desligar abre periodo a partir de hoje: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);

  -- 2) Religar no mesmo dia: o período some.
  update public.students set has_diet = true where id = v_solo;
  select count(*) into v_n from public.module_off_periods where student_id = v_solo and module = 'diet';
  v_out := v_out || format('desligar e religar no mesmo dia nao deixa periodo: %s | ', case when v_n = 0 then 'ok' else 'FALHOU (' || v_n || ')' end);

  -- 3) Religar dias depois: fecha no dia anterior (hoje volta a ser avaliado).
  insert into public.module_off_periods (student_id, module, from_date) values (v_solo, 'diet', v_today - 5);
  update public.students set has_diet = false where id = v_solo;  -- já desligada: não abre outro
  update public.students set has_diet = true where id = v_solo;
  select count(*) into v_n from public.module_off_periods
   where student_id = v_solo and module = 'diet' and from_date = v_today - 5 and to_date = v_today - 1;
  v_out := v_out || format('religar fecha o periodo no dia anterior: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);
  select count(*) into v_n from public.module_off_periods where student_id = v_solo and module = 'diet';
  v_out := v_out || format('sem periodo duplicado: %s | ', case when v_n = 1 then 'ok' else 'FALHOU (' || v_n || ')' end);

  -- 4) Treino segue a mesma regra, independente da Dieta.
  update public.students set has_workout = false where id = v_solo;
  select count(*) into v_n from public.module_off_periods where student_id = v_solo and module = 'workout' and to_date is null;
  v_out := v_out || format('treino desligado abre o proprio periodo: %s | ', case when v_n = 1 then 'ok' else 'FALHOU' end);
  update public.students set has_workout = true where id = v_solo;

  -- 5) Mudar outra coluna não mexe nos períodos.
  select count(*) into v_n from public.module_off_periods where student_id = v_solo;
  update public.students set has_diet = has_diet where id = v_solo;
  select count(*) - v_n into v_n from public.module_off_periods where student_id = v_solo;
  v_out := v_out || format('atualizar sem mudar a tela nao cria periodo: %s | ', case when v_n = 0 then 'ok' else 'FALHOU' end);

  -- 6) Permissões: a pessoa lê os próprios períodos; outra pessoa não; ninguém grava pelo navegador.
  insert into public.module_off_periods (student_id, module, from_date) values (v_stu_row, 'diet', v_today - 2);
  perform set_config('request.jwt.claims', json_build_object('sub', v_std, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.module_off_periods where student_id = v_solo;
  v_ok := v_n >= 1;
  select count(*) into v_n from public.module_off_periods where student_id = v_stu_row;
  v_out := v_out || format('le os proprios e nao os de outra pessoa: %s | ', case when v_ok and v_n = 0 then 'ok' else 'FALHOU' end);
  begin
    insert into public.module_off_periods (student_id, module, from_date) values (v_solo, 'workout', v_today);
    v_ok := false;
  exception when insufficient_privilege then v_ok := true; end;
  v_out := v_out || format('navegador nao grava periodo: %s | ', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', v_stu, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_n from public.module_off_periods where student_id = v_stu_row;
  v_out := v_out || format('aluno de time le os proprios: %s | ', case when v_n >= 1 then 'ok' else 'FALHOU' end);
  reset role;

  set local role anon;
  begin
    select count(*) into v_n from public.module_off_periods;
    v_ok := false;
  exception when insufficient_privilege then v_ok := true; end;
  v_out := v_out || format('anon sem acesso: %s', case when v_ok then 'ok' else 'FALHOU' end);
  reset role;

  raise exception 'TESTE CONCLUIDO (tudo revertido): %', v_out;
end $$;
