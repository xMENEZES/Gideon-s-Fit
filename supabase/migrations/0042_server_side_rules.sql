-- 0042: regras que só existiam no app passam a valer no banco (achados BAIXO-03, BAIXO-06 e
-- BAIXO-08 da revisão de segurança de 18/12/2026).
--   1) Endereço de notificação push: só servidores de push conhecidos (antes, qualquer https://,
--      e o servidor fazia POST nele).
--   2) Registro de refeição: hoje e até 3 dias antes (horário de Brasília), só em protocolo ativo
--      e a partir do início dele (antes: 5 dias, data UTC, sem conferir protocolo).
--   3) Data de início do protocolo gravada por usuário: só "hoje ± 1 dia" (antes, o cliente
--      escolhia qualquer data pelo RPC).
--   4) Aceite dos Termos: data e versão gravadas pelo servidor no cadastro (antes, só no
--      user_metadata, escrito e editável pelo navegador).
-- Compatível com o código atual da main: o app já segue todas essas regras. Só acrescenta
-- (funções, gatilho e colunas novas) e troca 3 políticas de meal_logs e 2 funções por versões
-- mais restritas. Reversão: 0042_rollback.sql. Teste: supabase/tests/server_side_rules_probe.sql.

-- ---------------------------------------------------------------------------------------------
-- Dia de hoje no horário de Brasília (o mesmo todayBR() do app)
-- ---------------------------------------------------------------------------------------------
create or replace function public.today_br()
returns date
language sql stable set search_path = public as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

grant execute on function public.today_br() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 1) Push: só servidores conhecidos
-- ---------------------------------------------------------------------------------------------
create or replace function public.is_known_push_endpoint(p_endpoint text)
returns boolean
language sql immutable set search_path = public as $$
  select p_endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)/'
$$;

grant execute on function public.is_known_push_endpoint(text) to authenticated;

create or replace function public.register_push_subscription(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_user_agent text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  if not public.is_known_push_endpoint(p_endpoint) then
    raise exception 'invalid_push_endpoint';
  end if;

  if (select count(*) from public.push_subscriptions
        where user_id = v_user and endpoint <> p_endpoint) >= 10 then
    raise exception 'quota_exceeded:push_subscriptions';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (v_user, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id,
        p256dh = excluded.p256dh,
        auth = excluded.auth,
        user_agent = excluded.user_agent;
end $$;

revoke execute on function public.register_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.register_push_subscription(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2) Registro de refeição: mesma regra da tela
-- ---------------------------------------------------------------------------------------------
create or replace function public.meal_log_allowed(p_meal_id uuid, p_log_date date)
returns boolean
language sql stable security definer set search_path = public as $$
  select p_log_date between public.today_br() - 3 and public.today_br()
     and exists (
       select 1 from public.meals m
       join public.protocols p on p.id = m.protocol_id
       where m.id = p_meal_id and p.is_active and p_log_date >= p.start_date
     )
$$;

revoke execute on function public.meal_log_allowed(uuid, date) from public, anon;
grant execute on function public.meal_log_allowed(uuid, date) to authenticated;

drop policy if exists "meal_logs_insert" on public.meal_logs;
drop policy if exists "meal_logs_update" on public.meal_logs;
drop policy if exists "meal_logs_delete" on public.meal_logs;

create policy "meal_logs_insert" on public.meal_logs for insert
  with check (
    created_by = (select auth.uid())
    and public.owns_meal(meal_id)
    and public.meal_log_allowed(meal_id, log_date)
  );
create policy "meal_logs_update" on public.meal_logs for update
  using (public.owns_meal(meal_id))
  with check (
    created_by = (select auth.uid())
    and public.owns_meal(meal_id)
    and public.meal_log_allowed(meal_id, log_date)
  );
-- Desmarcar continua valendo na mesma janela, mesmo que o protocolo tenha sido desativado.
create policy "meal_logs_delete" on public.meal_logs for delete
  using (
    log_date between public.today_br() - 3 and public.today_br()
    and public.owns_meal(meal_id)
  );

-- ---------------------------------------------------------------------------------------------
-- 3) Início do protocolo gravado por usuário: hoje ± 1 dia
-- ---------------------------------------------------------------------------------------------
-- Vale para gravações feitas com a sessão de alguém (auth.uid() presente), inclusive pelos RPCs
-- start_new_protocol, apply_protocol e create_generated_workout, que gravam p_start_date. O
-- servidor (chave de serviço) e o SQL Editor não passam por esta trava.
create or replace function public.guard_protocol_start_date()
returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.start_date is not distinct from old.start_date then
    return new;
  end if;
  if new.start_date not between public.today_br() - 1 and public.today_br() + 1 then
    raise exception 'invalid_start_date';
  end if;
  return new;
end $$;

revoke execute on function public.guard_protocol_start_date() from public, anon, authenticated;

create trigger guard_protocol_start_date
  before insert or update of start_date on public.protocols
  for each row execute function public.guard_protocol_start_date();

-- ---------------------------------------------------------------------------------------------
-- 4) Aceite dos Termos registrado pelo servidor
-- ---------------------------------------------------------------------------------------------
-- O navegador só diz que a caixa foi marcada (terms_accepted_at no user_metadata); a data e a
-- versão gravadas aqui são as do servidor. Ninguém altera pelo navegador (a 0015 só libera
-- update de full_name). Contas antigas e cadastros com Google ficam com null.
alter table public.profiles
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists terms_version text;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role;
  v_onboarded boolean := true;
  v_terms boolean := new.raw_user_meta_data ? 'terms_accepted_at';
begin
  if coalesce(new.raw_app_meta_data->>'provider', 'email') = 'google' then
    v_role := 'standard';
    v_onboarded := false;
  elsif new.raw_user_meta_data->>'role' = 'trainer' then
    v_role := 'trainer';
  else
    v_role := 'standard';
  end if;

  insert into public.profiles (id, role, full_name, email, onboarded, terms_accepted_at, terms_version)
  values (
    new.id,
    v_role,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.email,
    v_onboarded,
    case when v_terms then now() end,
    -- Data da versão dos Termos de Uso em vigor (página /termos). Mudou os Termos, mude aqui.
    case when v_terms then '2026-12-16' end
  );
  return new;
end;
$$;
