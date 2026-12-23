-- Reverte a 0046: o Status volta a avaliar os dias com a tela desligada. Rode DEPOIS de voltar o
-- deploy do app para uma versão sem os períodos desligados. Os períodos registrados se perdem.
drop trigger if exists track_module_state on public.students;
drop function if exists public.track_module_state();
drop function if exists public.set_module_state(uuid, text, boolean);
drop table if exists public.module_off_periods;
