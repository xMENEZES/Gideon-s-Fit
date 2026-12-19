-- 0043: operações de várias etapas numa transação só (BAIXO-05) e inatividade da sessão guardada
-- no servidor (BAIXO-01), da revisão de segurança de 18/12/2026.
--   1) Funções chamadas só pelo servidor (chave de serviço): aprovar entrada no time, sair do time,
--      remover aluno e desvincular o time antes de excluir a conta do profissional. Cada uma faz
--      todos os passos ou nenhum (antes eram vários pedidos separados, alguns sem conferir erro).
--   2) session_activity: último uso de cada sessão, gravado pelo middleware a cada 12 h
--      (touch_session_activity). check_session passa a recusar sessão sem uso há mais de 30 dias.
--      Antes a regra dependia só de um cookie, que a própria pessoa podia apagar.
-- Compatível com o código atual da main: as funções são novas e a check_session só acrescenta uma
-- condição (sessão sem registro em session_activity continua valendo). Reversão: 0043_rollback.sql.
-- Teste: supabase/tests/transactions_activity_probe.sql.

-- ---------------------------------------------------------------------------------------------
-- 1) Transações
-- ---------------------------------------------------------------------------------------------

-- Aprova o pedido de entrada no time. Devolve 'approved', 'not_found' (pedido inexistente, de outro
-- profissional ou já decidido) ou 'not_standard' (a pessoa já não é Usuário Padrão: o pedido é
-- recusado). Erro de cota (quota_exceeded:students) desfaz tudo e volta ao app.
create or replace function public.approve_join_request(
  p_request_id uuid,
  p_trainer_id uuid,
  p_has_workout boolean,
  p_has_diet boolean
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_email text;
  v_role public.user_role;
begin
  select user_id into v_user
    from public.team_join_requests
   where id = p_request_id and trainer_id = p_trainer_id and status = 'pending'
   for update;
  if not found then
    return 'not_found';
  end if;

  select email, role into v_email, v_role from public.profiles where id = v_user for update;
  if v_role is distinct from 'standard' then
    update public.team_join_requests set status = 'rejected', decided_at = now() where id = p_request_id;
    return 'not_standard';
  end if;

  insert into public.students (trainer_id, profile_id, email, has_workout, has_diet)
    values (p_trainer_id, v_user, v_email, p_has_workout, p_has_diet);
  update public.profiles set role = 'student' where id = v_user and role = 'standard';
  update public.team_join_requests set status = 'approved', decided_at = now() where id = p_request_id;
  -- Quem entrou num time não fica com outros pedidos abertos.
  update public.team_join_requests
     set status = 'rejected', decided_at = now()
   where user_id = v_user and status = 'pending';
  return 'approved';
end $$;

-- A pessoa sai do time: apaga o vínculo (e, em cascata, o que o profissional montou) e volta a
-- Usuário Padrão. Devolve false se ela não estava em time nenhum.
create or replace function public.leave_team(p_user_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  delete from public.students where profile_id = p_user_id and trainer_id <> p_user_id;
  if not found then
    return false;
  end if;
  update public.profiles set role = 'standard' where id = p_user_id and role = 'student';
  return true;
end $$;

-- O profissional remove um aluno do próprio time. Devolve false se o vínculo não é dele (ou é o
-- plano próprio).
create or replace function public.remove_student(p_student_id uuid, p_trainer_id uuid)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_profile uuid;
begin
  delete from public.students
   where id = p_student_id and trainer_id = p_trainer_id and profile_id <> p_trainer_id
  returning profile_id into v_profile;
  if v_profile is null then
    return false;
  end if;
  update public.profiles set role = 'standard' where id = v_profile and role = 'student';
  return true;
end $$;

-- Antes de excluir a conta do profissional: desvincula todos os alunos e os devolve a Usuário
-- Padrão. Devolve quantos alunos saíram. A exclusão da conta em si é pela API de Auth, depois.
create or replace function public.detach_team(p_trainer_id uuid)
returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_profiles uuid[];
begin
  with removed as (
    delete from public.students
     where trainer_id = p_trainer_id and profile_id <> p_trainer_id
    returning profile_id
  )
  select coalesce(array_agg(profile_id), '{}') into v_profiles from removed;

  update public.profiles set role = 'standard' where id = any(v_profiles) and role = 'student';
  return coalesce(array_length(v_profiles, 1), 0);
end $$;

revoke execute on function public.approve_join_request(uuid, uuid, boolean, boolean) from public, anon, authenticated;
revoke execute on function public.leave_team(uuid) from public, anon, authenticated;
revoke execute on function public.remove_student(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.detach_team(uuid) from public, anon, authenticated;
grant execute on function public.approve_join_request(uuid, uuid, boolean, boolean) to service_role;
grant execute on function public.leave_team(uuid) to service_role;
grant execute on function public.remove_student(uuid, uuid) to service_role;
grant execute on function public.detach_team(uuid) to service_role;

-- ---------------------------------------------------------------------------------------------
-- 2) Inatividade guardada no servidor
-- ---------------------------------------------------------------------------------------------
create table if not exists public.session_activity (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  last_seen timestamptz not null default now()
);

alter table public.session_activity enable row level security;
revoke all on public.session_activity from anon, authenticated;
-- Sem políticas: só o servidor (chave de serviço) e as funções abaixo leem e gravam.

-- Chamada pelo middleware (chave de serviço) no máximo a cada 12 h por sessão. Devolve:
--   'ok'       registrou o uso agora;
--   'inactive' a sessão ficou mais de 30 dias sem uso (não renova: o app encerra a sessão);
--   'unknown'  a sessão não existe ou não é dessa pessoa (nada é gravado).
-- Sessão sem registro (anterior a esta migração) ganha um agora: ninguém cai no dia do deploy.
create or replace function public.touch_session_activity(p_session_id uuid, p_user_id uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_last timestamptz;
begin
  if random() < 0.02 then
    delete from public.session_activity a
     where not exists (select 1 from auth.sessions s where s.id = a.session_id);
  end if;

  if not exists (select 1 from auth.sessions s where s.id = p_session_id and s.user_id = p_user_id) then
    return 'unknown';
  end if;

  select last_seen into v_last from public.session_activity where session_id = p_session_id for update;
  if found and v_last < now() - interval '30 days' then
    return 'inactive';
  end if;

  insert into public.session_activity (session_id, user_id, last_seen)
    values (p_session_id, p_user_id, now())
  on conflict (session_id) do update set last_seen = now();
  return 'ok';
end $$;

revoke execute on function public.touch_session_activity(uuid, uuid) from public, anon, authenticated;
grant execute on function public.touch_session_activity(uuid, uuid) to service_role;

-- check_session da 0041 + a condição de inatividade (30 dias, igual a INACTIVITY_LIMIT_DAYS).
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
  ) or exists (
    select 1
      from public.session_activity a
     where a.session_id = v_sid::uuid
       and a.last_seen < now() - interval '30 days'
  ) then
    raise sqlstate 'PGRST' using
      message = json_build_object('code', 'session_expired', 'message', 'Sessão encerrada. Entre novamente.')::text,
      detail = json_build_object('status', 401, 'headers', json_build_object())::text;
  end if;
end;
$$;

comment on function public.check_session() is
  'db_pre_request do PostgREST: recusa token de sessão encerrada, com mais de 90 dias (0041) ou sem uso há mais de 30 dias (0043).';

grant execute on function public.check_session() to anon, authenticated, service_role;
notify pgrst, 'reload config';
