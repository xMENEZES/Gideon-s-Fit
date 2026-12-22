-- Importação de treino por planilha (sem IA) e tipo do treino como etiqueta.
--
-- 1) `exercises.category`: tipo do treino em texto livre (ex.: Força, Resistência, Funcional,
--    Mobilidade, HIIT), opcional, até 40 caracteres. É só uma etiqueta mostrada no cartão: o jeito de
--    registrar continua sendo `kind` (séries e repetições, ou tempo e distância).
-- 2) As funções que COPIAM exercícios (novo protocolo duplicando o atual, aplicar e salvar modelo)
--    passam a levar a etiqueta junto: corpo igual ao da 0026, só com a coluna nova no insert.
-- 3) `import_workout_protocol`: grava o protocolo importado (abaixo).
--
-- `import_workout_protocol` grava o protocolo de treino, os dias e os exercícios numa única
-- transação (se algo falhar, nada muda), como `create_generated_workout` (0038), mas para quem
-- monta o plano: o profissional nos alunos do time dele e no plano próprio, e o Uso Pessoal no
-- plano próprio. Aluno de time não importa (o plano dele é do profissional).
-- O treino ativo (se houver) vai para o histórico, como em "Novo protocolo".
--
-- Roda com as permissões de quem chama (security invoker): as regras de acesso (RLS), as cotas
-- (14 dias, 40 exercícios por dia) e a trava da data de início (0042) continuam valendo.
-- O servidor do app já confere tudo antes (src/lib/import/workout-import.ts); as conferências
-- daqui repetem o essencial para quem chamar a função direto.
--
-- Só acrescenta (uma coluna opcional e uma função nova; as funções de cópia continuam com a mesma
-- assinatura): o código atual da main continua funcionando.
-- Reversão: 0044_rollback.sql. Teste: supabase/tests/import_workout_probe.sql.

alter table public.exercises add column if not exists category text;
alter table public.exercises drop constraint if exists exercises_category_len;
alter table public.exercises add constraint exercises_category_len
  check (category is null or char_length(btrim(category)) between 1 and 40);

create or replace function public.start_new_protocol(
  p_student_id uuid,
  p_type public.protocol_type,
  p_end_date date,
  p_duplicate boolean,
  p_start_date date default current_date
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_old_protocol_id uuid;
  v_old_notes text;
  v_new_protocol_id uuid;
  v_old_day record;
  v_new_day_id uuid;
  v_old_meal record;
  v_new_meal_id uuid;
  v_old_option record;
  v_new_option_id uuid;
begin
  update public.protocols
    set is_active = false
    where student_id = p_student_id
      and type = p_type
      and is_active
    returning id, notes into v_old_protocol_id, v_old_notes;

  insert into public.protocols (student_id, type, start_date, end_date, created_by, notes)
  values (
    p_student_id, p_type, p_start_date, p_end_date, auth.uid(),
    case when p_duplicate then v_old_notes else null end
  )
  returning id into v_new_protocol_id;

  if p_duplicate and v_old_protocol_id is not null then
    if p_type = 'workout' then
      for v_old_day in
        select * from public.workout_days where protocol_id = v_old_protocol_id order by sort_order
      loop
        insert into public.workout_days (protocol_id, name, sort_order)
        values (v_new_protocol_id, v_old_day.name, v_old_day.sort_order)
        returning id into v_new_day_id;

        insert into public.exercises
          (workout_day_id, name, kind, sets, reps, rest_seconds, recommended_load_kg,
           target_minutes, target_distance_km, video_url, notes, category, sort_order)
        select v_new_day_id, name, kind, sets, reps, rest_seconds, recommended_load_kg,
               target_minutes, target_distance_km, video_url, notes, category, sort_order
        from public.exercises
        where workout_day_id = v_old_day.id
        order by sort_order;
      end loop;
    elsif p_type = 'diet' then
      for v_old_meal in
        select * from public.meals where protocol_id = v_old_protocol_id order by sort_order
      loop
        insert into public.meals (protocol_id, name, suggested_time, sort_order)
        values (v_new_protocol_id, v_old_meal.name, v_old_meal.suggested_time, v_old_meal.sort_order)
        returning id into v_new_meal_id;

        for v_old_option in
          select * from public.meal_options where meal_id = v_old_meal.id order by sort_order
        loop
          insert into public.meal_options (meal_id, label, sort_order)
          values (v_new_meal_id, v_old_option.label, v_old_option.sort_order)
          returning id into v_new_option_id;

          insert into public.meal_items
            (meal_option_id, food_name, quantity, unit, notes, choice_group, sort_order)
          select v_new_option_id, food_name, quantity, unit, notes, choice_group, sort_order
          from public.meal_items
          where meal_option_id = v_old_option.id
          order by sort_order;
        end loop;
      end loop;
    end if;
  end if;

  return v_new_protocol_id;
end;
$$;

create or replace function public.copy_protocol_content(p_source uuid, p_target uuid)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_source_type public.protocol_type;
  v_target_type public.protocol_type;
  v_day record;
  v_new_day_id uuid;
  v_meal record;
  v_new_meal_id uuid;
  v_option record;
  v_new_option_id uuid;
begin
  select type into v_source_type from public.protocols where id = p_source;
  select type into v_target_type from public.protocols where id = p_target;
  if v_source_type is null or v_target_type is null then
    raise exception 'Protocolo não encontrado';
  end if;
  if v_source_type <> v_target_type then
    raise exception 'Os protocolos precisam ser do mesmo tipo';
  end if;

  if v_source_type = 'workout' then
    for v_day in
      select * from public.workout_days where protocol_id = p_source order by sort_order
    loop
      insert into public.workout_days (protocol_id, name, sort_order)
      values (p_target, v_day.name, v_day.sort_order)
      returning id into v_new_day_id;

      insert into public.exercises
        (workout_day_id, name, kind, sets, reps, rest_seconds, recommended_load_kg,
         target_minutes, target_distance_km, video_url, notes, category, sort_order)
      select v_new_day_id, name, kind, sets, reps, rest_seconds, recommended_load_kg,
             target_minutes, target_distance_km, video_url, notes, category, sort_order
      from public.exercises
      where workout_day_id = v_day.id
      order by sort_order;
    end loop;
  else
    for v_meal in
      select * from public.meals where protocol_id = p_source order by sort_order
    loop
      insert into public.meals (protocol_id, name, suggested_time, sort_order)
      values (p_target, v_meal.name, v_meal.suggested_time, v_meal.sort_order)
      returning id into v_new_meal_id;

      for v_option in
        select * from public.meal_options where meal_id = v_meal.id order by sort_order
      loop
        insert into public.meal_options (meal_id, label, sort_order)
        values (v_new_meal_id, v_option.label, v_option.sort_order)
        returning id into v_new_option_id;

        insert into public.meal_items
          (meal_option_id, food_name, quantity, unit, notes, choice_group, sort_order)
        select v_new_option_id, food_name, quantity, unit, notes, choice_group, sort_order
        from public.meal_items
        where meal_option_id = v_option.id
        order by sort_order;
      end loop;
    end loop;
  end if;
end;
$$;

-- Privilégios iguais aos da 0020 (create or replace já os preserva; reaplicado por segurança).
revoke execute on function
  public.start_new_protocol(uuid, public.protocol_type, date, boolean, date),
  public.copy_protocol_content(uuid, uuid)
  from public, anon;
grant execute on function
  public.start_new_protocol(uuid, public.protocol_type, date, boolean, date),
  public.copy_protocol_content(uuid, uuid)
  to authenticated;

-- p_days: [{ "name": "A - Peito", "exercises": [
--   { "kind": "strength", "name": "Supino reto", "sets": 4, "reps": "8-12", "rest_seconds": 60,
--     "recommended_load_kg": 20, "target_minutes": null, "target_distance_km": null,
--     "video_url": null, "notes": null, "category": "Hipertrofia" },
--   { "kind": "cardio", "name": "Esteira", "target_minutes": 20, "target_distance_km": null, ... } ] }]
create or replace function public.import_workout_protocol(
  p_student_id uuid,
  p_start_date date,
  p_end_date date,
  p_days jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_protocol_id uuid;
  v_day jsonb;
  v_ex jsonb;
  v_day_id uuid;
  v_day_position int := 0;
  v_ex_position int;
  v_kind text;
  v_sets int;
  v_rest int;
  v_load numeric;
  v_minutes int;
  v_km numeric;
  v_video text;
  v_notes text;
  v_category text;
begin
  -- Só quem monta este plano: o profissional do aluno (no plano próprio, a própria pessoa).
  if not exists (
    select 1 from public.students where id = p_student_id and trainer_id = auth.uid()
  ) then
    raise exception 'import_forbidden';
  end if;
  if p_end_date is null or p_start_date is null or p_end_date < p_start_date then
    raise exception 'import_invalid';
  end if;
  if p_days is null or jsonb_typeof(p_days) <> 'array'
     or jsonb_array_length(p_days) < 1 or jsonb_array_length(p_days) > 14 then
    raise exception 'import_invalid';
  end if;

  update public.protocols
    set is_active = false
    where student_id = p_student_id and type = 'workout' and is_active;

  insert into public.protocols (student_id, type, start_date, end_date, created_by)
  values (p_student_id, 'workout', p_start_date, p_end_date, auth.uid())
  returning id into v_protocol_id;

  for v_day in select value from jsonb_array_elements(p_days) loop
    if coalesce(jsonb_typeof(v_day), '') <> 'object'
       or coalesce(jsonb_typeof(v_day->'name'), '') <> 'string'
       or char_length(v_day->>'name') not between 2 and 80
       or coalesce(jsonb_typeof(v_day->'exercises'), '') <> 'array'
       or jsonb_array_length(v_day->'exercises') < 1
       or jsonb_array_length(v_day->'exercises') > 40 then
      raise exception 'import_invalid';
    end if;

    insert into public.workout_days (protocol_id, name, sort_order)
    values (v_protocol_id, v_day->>'name', v_day_position)
    returning id into v_day_id;
    v_day_position := v_day_position + 1;
    v_ex_position := 0;

    for v_ex in select value from jsonb_array_elements(v_day->'exercises') loop
      v_kind := v_ex->>'kind';
      if coalesce(jsonb_typeof(v_ex), '') <> 'object'
         or coalesce(jsonb_typeof(v_ex->'name'), '') <> 'string'
         or char_length(v_ex->>'name') not between 2 and 120
         or coalesce(v_kind, '') not in ('strength', 'cardio')
         or coalesce(jsonb_typeof(v_ex->'notes'), 'null') not in ('null', 'string')
         or char_length(coalesce(v_ex->>'notes', '')) > 1000
         or coalesce(jsonb_typeof(v_ex->'video_url'), 'null') not in ('null', 'string')
         or char_length(coalesce(v_ex->>'video_url', '')) > 2048
         or (v_ex->>'video_url' is not null and v_ex->>'video_url' !~* '^https?://')
         or coalesce(jsonb_typeof(v_ex->'category'), 'null') not in ('null', 'string')
         or (v_ex->>'category' is not null and char_length(btrim(v_ex->>'category')) not between 1 and 40) then
        raise exception 'import_invalid';
      end if;
      v_notes := nullif(v_ex->>'notes', '');
      v_video := nullif(v_ex->>'video_url', '');
      v_category := nullif(btrim(v_ex->>'category'), '');

      if v_kind = 'strength' then
        if coalesce(jsonb_typeof(v_ex->'sets'), '') <> 'number' or (v_ex->>'sets') !~ '^[0-9]{1,2}$'
           or (v_ex->>'sets')::int not between 1 and 50
           or coalesce(jsonb_typeof(v_ex->'reps'), '') <> 'string'
           or char_length(v_ex->>'reps') not between 1 and 40
           or coalesce(jsonb_typeof(v_ex->'rest_seconds'), 'null') not in ('null', 'number')
           or (v_ex->>'rest_seconds' is not null and ((v_ex->>'rest_seconds') !~ '^[0-9]{1,4}$'
               or (v_ex->>'rest_seconds')::int not between 5 and 3600))
           or coalesce(jsonb_typeof(v_ex->'recommended_load_kg'), 'null') not in ('null', 'number')
           or (v_ex->>'recommended_load_kg' is not null
               and (v_ex->>'recommended_load_kg')::numeric not between 0 and 9999.99) then
          raise exception 'import_invalid';
        end if;
        v_sets := (v_ex->>'sets')::int;
        v_rest := (v_ex->>'rest_seconds')::int;
        v_load := (v_ex->>'recommended_load_kg')::numeric;

        insert into public.exercises
          (workout_day_id, name, kind, sets, reps, rest_seconds, recommended_load_kg, video_url, notes, category, sort_order)
        values
          (v_day_id, v_ex->>'name', 'strength', v_sets, v_ex->>'reps', v_rest, v_load, v_video, v_notes, v_category, v_ex_position);
      else
        if coalesce(jsonb_typeof(v_ex->'target_minutes'), 'null') not in ('null', 'number')
           or (v_ex->>'target_minutes' is not null and ((v_ex->>'target_minutes') !~ '^[0-9]{1,4}$'
               or (v_ex->>'target_minutes')::int not between 1 and 1440))
           or coalesce(jsonb_typeof(v_ex->'target_distance_km'), 'null') not in ('null', 'number')
           or (v_ex->>'target_distance_km' is not null
               and ((v_ex->>'target_distance_km')::numeric <= 0 or (v_ex->>'target_distance_km')::numeric > 1000))
           or (v_ex->>'target_minutes' is null and v_ex->>'target_distance_km' is null) then
          raise exception 'import_invalid';
        end if;
        v_minutes := (v_ex->>'target_minutes')::int;
        v_km := (v_ex->>'target_distance_km')::numeric;

        insert into public.exercises
          (workout_day_id, name, kind, target_minutes, target_distance_km, rest_seconds, video_url, notes, category, sort_order)
        values
          (v_day_id, v_ex->>'name', 'cardio', v_minutes, v_km, null, v_video, v_notes, v_category, v_ex_position);
      end if;
      v_ex_position := v_ex_position + 1;
    end loop;
  end loop;

  return v_protocol_id;
end;
$$;

revoke execute on function public.import_workout_protocol(uuid, date, date, jsonb) from public, anon;
grant execute on function public.import_workout_protocol(uuid, date, date, jsonb) to authenticated;
