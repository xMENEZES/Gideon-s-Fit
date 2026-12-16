-- Reversão da 0040 (editar e apagar registro de carga).
-- Rode só se o código que edita/apaga registros já saiu do ar. Registros já editados ficam como
-- estão; os apagados não voltam.

drop policy if exists "load_logs_update" on public.exercise_load_logs;
drop policy if exists "load_logs_delete" on public.exercise_load_logs;
revoke update, delete on public.exercise_load_logs from authenticated;

drop trigger if exists exercise_load_logs_kind_guard on public.exercise_load_logs;
create trigger exercise_load_logs_kind_guard before insert on public.exercise_load_logs
  for each row execute function public.exercise_load_logs_kind_guard();

create or replace function public.score_from_load_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_student uuid;
begin
  select p.student_id into v_student
  from public.exercises e
  join public.workout_days d on d.id = e.workout_day_id
  join public.protocols p on p.id = d.protocol_id
  where e.id = new.exercise_id;
  if v_student is not null then
    perform public.recompute_daily_score(v_student, new.logged_at);
  end if;
  return null;
end $$;
revoke execute on function public.score_from_load_log() from public, anon, authenticated;

drop trigger if exists score_from_load_log on public.exercise_load_logs;
create trigger score_from_load_log after insert on public.exercise_load_logs
  for each row execute function public.score_from_load_log();
