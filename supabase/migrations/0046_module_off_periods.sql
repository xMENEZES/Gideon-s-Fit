-- Tela desligada não é avaliada no Status.
--
-- Até aqui, desligar Treino ou Dieta (Configurações > Opções de Uso, ou o profissional na
-- configuração do aluno) só escondia a tela: no Status, quem tinha histórico continuava vendo os
-- dias seguintes avaliados como "nada feito". Agora o banco guarda QUANDO cada tela ficou desligada,
-- e o Status deixa de avaliar esses dias. O que foi feito antes de desligar continua no calendário,
-- para consulta; ao religar, a avaliação volta a partir daquele dia.
--
-- 1) `module_off_periods`: um período por vez em que a tela ficou desligada. `from_date` é o primeiro
--    dia sem avaliação; `to_date` o último (nulo = ainda desligada). Datas no horário de Brasília.
-- 2) Gatilho em `students`: ao mudar `has_workout`/`has_diet` (por qualquer caminho: tela de opções,
--    configuração do aluno, aprovação de entrada no time, saída do time), abre ou fecha o período.
--    Desligar e religar no mesmo dia não deixa período nenhum.
-- 3) Preenchimento das telas que JÁ estão desligadas (não se sabe o dia): a partir do dia seguinte ao
--    último registro naquela tela (carga, cardio ou descanso no treino; refeição marcada na dieta);
--    sem registro, desde o início do primeiro protocolo daquela tela; sem protocolo, a partir de hoje.
--
-- Só acrescenta (tabela, função e gatilho novos): o código atual da main continua funcionando.
-- Reversão: 0046_rollback.sql. Teste: supabase/tests/module_off_probe.sql.

create table if not exists public.module_off_periods (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  module text not null check (module in ('workout', 'diet')),
  from_date date not null,
  to_date date,
  created_at timestamptz not null default now(),
  constraint module_off_periods_range check (to_date is null or to_date >= from_date)
);

create index if not exists idx_module_off_periods_student on public.module_off_periods (student_id);
-- No máximo um período aberto por tela.
create unique index if not exists module_off_periods_one_open
  on public.module_off_periods (student_id, module) where to_date is null;

alter table public.module_off_periods enable row level security;
revoke all on public.module_off_periods from anon, authenticated;
grant select on public.module_off_periods to authenticated;
-- Quem vê o resultado diário de um plano (a própria pessoa e o profissional dela) vê os períodos.
-- Ninguém grava pelo navegador: só o gatilho abaixo e o preenchimento desta migração.
drop policy if exists "module_off_periods_select" on public.module_off_periods;
create policy "module_off_periods_select" on public.module_off_periods for select to authenticated
  using (public.can_read_student_scores(student_id));

-- Liga ou desliga uma tela a partir de hoje.
create or replace function public.set_module_state(p_student uuid, p_module text, p_on boolean)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_today date := public.today_br();
begin
  if p_on then
    -- Desligou e religou no mesmo dia: o período não chegou a valer.
    delete from public.module_off_periods
     where student_id = p_student and module = p_module and to_date is null and from_date >= v_today;
    -- Religou: hoje já volta a ser avaliado.
    update public.module_off_periods
       set to_date = v_today - 1
     where student_id = p_student and module = p_module and to_date is null;
  else
    insert into public.module_off_periods (student_id, module, from_date)
    values (p_student, p_module, v_today)
    on conflict (student_id, module) where to_date is null do nothing;
  end if;
end $$;

revoke execute on function public.set_module_state(uuid, text, boolean) from public, anon, authenticated;

create or replace function public.track_module_state()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if not new.has_workout then perform public.set_module_state(new.id, 'workout', false); end if;
    if not new.has_diet then perform public.set_module_state(new.id, 'diet', false); end if;
  else
    if new.has_workout is distinct from old.has_workout then
      perform public.set_module_state(new.id, 'workout', new.has_workout);
    end if;
    if new.has_diet is distinct from old.has_diet then
      perform public.set_module_state(new.id, 'diet', new.has_diet);
    end if;
  end if;
  return null;
end $$;

revoke execute on function public.track_module_state() from public, anon, authenticated;

drop trigger if exists track_module_state on public.students;
create trigger track_module_state
  after insert or update of has_workout, has_diet on public.students
  for each row execute function public.track_module_state();

-- Preenchimento: telas que já estão desligadas hoje e ainda sem período aberto.
insert into public.module_off_periods (student_id, module, from_date)
select s.id, 'workout',
  least(
    public.today_br(),
    coalesce(
      (select greatest(
                (select max(l.logged_at)
                   from public.exercise_load_logs l
                   join public.exercises e on e.id = l.exercise_id
                   join public.workout_days d on d.id = e.workout_day_id
                   join public.protocols p on p.id = d.protocol_id
                  where p.student_id = s.id and p.type = 'workout'),
                (select max(r.rest_date) from public.rest_days r where r.student_id = s.id)
              ) + 1),
      (select min(p.start_date) from public.protocols p where p.student_id = s.id and p.type = 'workout'),
      public.today_br()
    )
  )
from public.students s
where not s.has_workout
  and not exists (select 1 from public.module_off_periods o
                   where o.student_id = s.id and o.module = 'workout' and o.to_date is null);

insert into public.module_off_periods (student_id, module, from_date)
select s.id, 'diet',
  least(
    public.today_br(),
    coalesce(
      (select max(ml.log_date) + 1
         from public.meal_logs ml
         join public.meals m on m.id = ml.meal_id
         join public.protocols p on p.id = m.protocol_id
        where p.student_id = s.id and p.type = 'diet'),
      (select min(p.start_date) from public.protocols p where p.student_id = s.id and p.type = 'diet'),
      public.today_br()
    )
  )
from public.students s
where not s.has_diet
  and not exists (select 1 from public.module_off_periods o
                   where o.student_id = s.id and o.module = 'diet' and o.to_date is null);
