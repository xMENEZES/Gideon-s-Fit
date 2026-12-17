-- Proteção de sessão no banco: token de sessão encerrada deixa de valer na hora.
--
-- Até aqui, depois de "Sair", de trocar a senha ou de ter a sessão derrubada, o token de acesso
-- (validade de 1 h) continuava lendo e gravando no banco até expirar: o PostgREST só confere a
-- assinatura e a validade do token, não se a sessão ainda existe.
--
-- Agora o PostgREST roda public.check_session() antes de cada pedido (db_pre_request). Para quem
-- está logado (papel authenticated), confere em auth.sessions que:
-- 1) a sessão do token (claim session_id) ainda existe;
-- 2) ela não passou do prazo de encerramento (not_after), quando houver;
-- 3) ela tem no máximo 90 dias (tempo máximo de sessão; depois disso é preciso entrar de novo).
-- Se não, o pedido é recusado com 401 e a mensagem "session_expired".
--
-- Visitante (anon) e o servidor (service_role) não são afetados. Token sem session_id (nunca
-- emitido pelo login do Supabase; só os testes SQL simulam assim) também passa.
-- Só acrescenta (o código atual da main continua funcionando: quem tem sessão válida não percebe
-- nada). Reversão: 0041_rollback.sql
--
-- O prazo de 90 dias também está no app (src/lib/session-policy.ts, SESSION_MAX_AGE_DAYS): mudou
-- um, mude o outro.

create or replace function public.check_session() returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  v_claims jsonb := nullif(current_setting('request.jwt.claims', true), '')::jsonb;
  v_sid text;
begin
  if v_claims is null or v_claims ->> 'role' is distinct from 'authenticated' then
    return;
  end if;

  v_sid := nullif(v_claims ->> 'session_id', '');
  if v_sid is null then
    return;
  end if;

  if not exists (
    select 1
      from auth.sessions s
     where s.id = v_sid::uuid
       and (s.not_after is null or s.not_after > now())
       and s.created_at > now() - interval '90 days'
  ) then
    raise sqlstate 'PGRST' using
      message = json_build_object('code', 'session_expired', 'message', 'Sessão encerrada. Entre novamente.')::text,
      detail = json_build_object('status', 401, 'headers', json_build_object())::text;
  end if;
end;
$$;

comment on function public.check_session() is
  'db_pre_request do PostgREST: recusa token de sessão encerrada ou com mais de 90 dias (0041).';

-- Roda com o papel do pedido (anon, authenticated, service_role); não revela nada.
grant execute on function public.check_session() to anon, authenticated, service_role;

alter role authenticator set pgrst.db_pre_request = 'public.check_session';
notify pgrst, 'reload config';
