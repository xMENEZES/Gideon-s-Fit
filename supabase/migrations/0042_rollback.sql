-- Reversão da 0042_server_side_rules.sql: volta às regras anteriores (0015, 0021 e 0034).
-- As colunas terms_accepted_at e terms_version ficam (apagá-las perderia o registro dos aceites);
-- para removê-las de vez, descomente o último bloco.

-- 4) Cadastro: handle_new_user da 0015
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role public.user_role;
  v_onboarded boolean := true;
begin
  if coalesce(new.raw_app_meta_data->>'provider', 'email') = 'google' then
    v_role := 'standard';
    v_onboarded := false;
  elsif new.raw_user_meta_data->>'role' = 'trainer' then
    v_role := 'trainer';
  else
    v_role := 'standard';
  end if;

  insert into public.profiles (id, role, full_name, email, onboarded)
  values (
    new.id,
    v_role,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    new.email,
    v_onboarded
  );
  return new;
end;
$$;

-- 3) Início do protocolo
drop trigger if exists guard_protocol_start_date on public.protocols;
drop function if exists public.guard_protocol_start_date();

-- 2) Registro de refeição: políticas da 0021
drop policy if exists "meal_logs_insert" on public.meal_logs;
drop policy if exists "meal_logs_update" on public.meal_logs;
drop policy if exists "meal_logs_delete" on public.meal_logs;

create policy "meal_logs_insert" on public.meal_logs for insert
  with check (
    created_by = (select auth.uid())
    and log_date between current_date - 5 and current_date + 1
    and public.owns_meal(meal_id)
  );
create policy "meal_logs_update" on public.meal_logs for update
  using (public.owns_meal(meal_id))
  with check (
    created_by = (select auth.uid())
    and log_date between current_date - 5 and current_date + 1
    and public.owns_meal(meal_id)
  );
create policy "meal_logs_delete" on public.meal_logs for delete
  using (
    log_date between current_date - 5 and current_date + 1
    and public.owns_meal(meal_id)
  );

drop function if exists public.meal_log_allowed(uuid, date);

-- 1) Push: register_push_subscription da 0034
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

drop function if exists public.is_known_push_endpoint(text);
drop function if exists public.today_br();

-- alter table public.profiles drop column if exists terms_accepted_at, drop column if exists terms_version;
