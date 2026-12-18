-- Reversão da 0043: volta a check_session da 0041 e remove as funções e a tabela novas.
-- ATENÇÃO: o app da versão com a 0043 chama approve_join_request, leave_team, remove_student,
-- detach_team e touch_session_activity. Reverta o deploy do app ANTES de rodar este arquivo.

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
grant execute on function public.check_session() to anon, authenticated, service_role;

drop function if exists public.touch_session_activity(uuid, uuid);
drop table if exists public.session_activity;

drop function if exists public.approve_join_request(uuid, uuid, boolean, boolean);
drop function if exists public.leave_team(uuid);
drop function if exists public.remove_student(uuid, uuid);
drop function if exists public.detach_team(uuid);

notify pgrst, 'reload config';
