-- Teste da migração 0041 (proteção de sessão no banco).
-- Rode DEPOIS da 0041, no SQL Editor (papel postgres). Precisa de pelo menos um usuário cadastrado.
-- Tudo é desfeito: o bloco termina com um erro de propósito, que reverte as sessões de teste criadas.
-- O resultado aparece na mensagem "TESTE CONCLUIDO (tudo revertido)". Cada item deve dizer "ok".
-- Cada papel é "vestido" pelo mesmo método do rls_isolation_probe.sql.

do $$
declare
  v_user uuid;
  v_fresh uuid := gen_random_uuid();
  v_old uuid := gen_random_uuid();
  v_almost uuid := gen_random_uuid();
  v_closed uuid := gen_random_uuid();
  v_cfg text;
  v_err text;
  v_passed boolean;
  v_out text := '';
  c record;
begin
  select id into v_user from auth.users order by created_at limit 1;
  if v_user is null then
    raise exception 'Nenhum usuário cadastrado para o teste.';
  end if;

  insert into auth.sessions (id, user_id, created_at, updated_at) values
    (v_fresh,  v_user, now(),                      now()),
    (v_old,    v_user, now() - interval '91 days', now()),
    (v_almost, v_user, now() - interval '89 days', now());
  insert into auth.sessions (id, user_id, created_at, updated_at, not_after) values
    (v_closed, v_user, now(), now(), now() - interval '1 minute');

  -- 1. Ligada no PostgREST
  select array_to_string(rolconfig, ',') into v_cfg from pg_roles where rolname = 'authenticator';
  v_out := v_out || format(E'\n1. db_pre_request configurado: %s',
    case when v_cfg like '%pgrst.db_pre_request=public.check_session%' then 'ok'
         else 'FALHOU (' || coalesce(v_cfg, 'vazio') || ')' end);

  -- 2. Função segura (security definer, search_path vazio)
  v_out := v_out || format(E'\n2. security definer com search_path fixo: %s',
    case when exists (select 1 from pg_proc
                       where proname = 'check_session' and pronamespace = 'public'::regnamespace
                         and prosecdef and array_to_string(proconfig, ',') like 'search_path=%')
         then 'ok' else 'FALHOU' end);

  for c in
    select * from (values
      (3,  'visitante (anon) passa',                       'anon',          null::uuid, null::uuid, true),
      (4,  'servidor (service_role) passa',                'service_role',  null,       null,       true),
      (5,  'token sem session_id passa',                   'authenticated', v_user,     null,       true),
      (6,  'sessão ativa passa',                           'authenticated', v_user,     v_fresh,    true),
      (7,  'sessão com 89 dias passa',                     'authenticated', v_user,     v_almost,   true),
      (8,  'sessão inexistente (saiu) é barrada',          'authenticated', v_user,     gen_random_uuid(), false),
      (9,  'sessão com 91 dias é barrada',                 'authenticated', v_user,     v_old,      false),
      (10, 'sessão com prazo vencido (not_after) é barrada','authenticated', v_user,     v_closed,   false)
    ) as t(n, label, role, sub, sid, should_pass)
    order by n
  loop
    perform set_config('request.jwt.claims',
      jsonb_strip_nulls(jsonb_build_object('role', c.role, 'sub', c.sub, 'session_id', c.sid))::text, true);
    v_err := null;
    begin
      execute format('set local role %I', c.role);
      perform public.check_session();
      v_passed := true;
    exception when others then
      v_passed := false;
      v_err := sqlerrm;
    end;
    reset role;

    v_out := v_out || format(E'\n%s. %s: %s', c.n, c.label,
      case
        when v_passed = c.should_pass and (v_passed or v_err like '%session_expired%') then 'ok'
        else 'FALHOU (' || coalesce(v_err, 'passou') || ')'
      end);
  end loop;

  raise exception 'TESTE CONCLUIDO (tudo revertido):%', v_out;
end;
$$;
