-- Editar e apagar registro de carga (histórico do exercício).
--
-- Até aqui o histórico era só de acréscimo (sem update nem delete). Agora quem registrou pode:
-- 1) EDITAR os valores do próprio registro: carga, repetições, séries feitas e equipamento (e,
--    no cardio, minutos e km). A DATA, o exercício e o autor não mudam: o dia treinado, as
--    sequências e os selos dependem da data.
-- 2) APAGAR o próprio registro. O resultado do dia (daily_scores) é recalculado; os selos já
--    conquistados ficam (selo conquistado é para sempre, ver 0027).
-- O profissional continua só lendo os registros dos alunos.
--
-- Só acrescenta permissões (antes nenhum update/delete passava pelas regras de acesso) e passa a
-- conferir o tipo do exercício também na edição: o código atual da main continua funcionando.
-- Reversão: 0040_rollback.sql

-- Colunas que a pessoa pode alterar (as demais, como logged_at, exercise_id e created_by, não).
revoke update on public.exercise_load_logs from authenticated, anon;
grant update (weight_kg, weight_text, reps_done, reps_text, sets_done, equipment, duration_minutes, distance_km)
  on public.exercise_load_logs to authenticated;
grant delete on public.exercise_load_logs to authenticated;

create policy "load_logs_update" on public.exercise_load_logs for update
  using (created_by = (select auth.uid()) and public.owns_exercise_as_student(exercise_id))
  with check (created_by = (select auth.uid()) and public.owns_exercise_as_student(exercise_id));

create policy "load_logs_delete" on public.exercise_load_logs for delete
  using (created_by = (select auth.uid()) and public.owns_exercise_as_student(exercise_id));

-- Musculação continua com carga (sem minutos/km) e cardio com minutos e/ou km também ao editar.
drop trigger if exists exercise_load_logs_kind_guard on public.exercise_load_logs;
create trigger exercise_load_logs_kind_guard before insert or update on public.exercise_load_logs
  for each row execute function public.exercise_load_logs_kind_guard();

-- O resultado do dia também é recalculado quando um registro é apagado.
create or replace function public.score_from_load_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_student uuid;
  v_exercise uuid;
  v_date date;
begin
  if tg_op = 'DELETE' then
    v_exercise := old.exercise_id;
    v_date := old.logged_at;
  else
    v_exercise := new.exercise_id;
    v_date := new.logged_at;
  end if;
  -- Em exclusão em cascata (exercício, dia ou protocolo apagados) o exercício já não existe: não
  -- recalcula, e o resultado do dia fica como estava (mesma regra das refeições).
  select p.student_id into v_student
  from public.exercises e
  join public.workout_days d on d.id = e.workout_day_id
  join public.protocols p on p.id = d.protocol_id
  where e.id = v_exercise;
  if v_student is not null then
    perform public.recompute_daily_score(v_student, v_date);
  end if;
  return null;
end $$;
revoke execute on function public.score_from_load_log() from public, anon, authenticated;

drop trigger if exists score_from_load_log on public.exercise_load_logs;
create trigger score_from_load_log after insert or delete on public.exercise_load_logs
  for each row execute function public.score_from_load_log();
