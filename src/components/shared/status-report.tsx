import { Suspense } from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { addDays, isIsoDate, todayBR } from "@/lib/dates";
import {
  buildMealHistoryStatus,
  buildMealRangeStatus,
  buildMealStatus,
  buildWorkoutHistoryStatus,
  buildWorkoutRangeStatus,
  buildWorkoutStatus,
  clampRange,
  loadMealRows,
  loadWorkoutEntries,
  type ProtocolPeriod,
} from "@/lib/status";
import { formatDate, formatShort } from "@/lib/status-format";
import { AchievementsPanel } from "@/components/shared/achievements-panel";
import { AchievementsCard } from "@/components/shared/achievements-card";
import { AchievementsSkeleton } from "@/components/shared/achievements-skeleton";
import { ACHIEVEMENTS_COOKIE, achievementsOpen } from "@/lib/achievements-pref";
import { visibleSealLines } from "@/lib/streaks";
import { type PeriodPreset } from "@/components/shared/status-calendar";
import { StatusExplorer, type DietPanel, type WorkoutPanel } from "@/components/shared/status-explorer";
import { cn } from "@/lib/utils";
import { loadOffRanges } from "@/lib/module-off";

// Sem parâmetros: todo o histórico. `ver=atual` (ou `treino`/`alimentar`): um protocolo. `de`/`ate`: atalhos.
export type StatusSearchParams = { treino?: string; alimentar?: string; de?: string; ate?: string; ver?: string };

function periodLabel(period: ProtocolPeriod) {
  return `${formatShort(period.start_date)} a ${formatShort(period.end_date)}`;
}

function pick(periods: ProtocolPeriod[], requested: string | undefined) {
  return (
    periods.find((period) => period.id === requested) ??
    periods.find((period) => period.is_active) ??
    periods[0] ??
    null
  );
}

function PeriodChips({
  periods,
  selectedId,
  hrefFor,
}: {
  periods: ProtocolPeriod[];
  selectedId: string;
  hrefFor: (id: string) => string;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {periods.map((period) => (
        <Link
          key={period.id}
          href={hrefFor(period.id)}
          scroll={false}
          className={cn(
            "inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-colors",
            period.id === selectedId
              ? "border-primary-ink bg-primary text-primary-foreground"
              : "border-border hover:bg-muted"
          )}
        >
          {periodLabel(period)}
          {period.is_active && <span className="text-xs opacity-80">(atual)</span>}
        </Link>
      ))}
    </div>
  );
}

// Explica até onde a contagem vai: protocolo em andamento é parcial; protocolo
// ativo e vencido continua contando até hoje, porque a pessoa segue usando.
function PeriodNote({
  period,
  partial,
  today,
}: {
  period: ProtocolPeriod | null;
  partial: boolean;
  today: string;
}) {
  if (!period || !period.is_active) return null;
  if (partial) {
    return <p className="text-xs text-muted-foreground">Período em andamento (resultado parcial).</p>;
  }
  return (
    <p className="text-xs text-muted-foreground">
      Protocolo vencido em {formatDate(period.end_date)}, mas ainda em uso. A contagem considera até hoje (
      {formatDate(today)}).
    </p>
  );
}

// Status avaliativo de uma pessoa: dias treinados (a partir das cargas registradas) e
// refeições feitas por dia, protocolo por protocolo. A mesma tela serve ao profissional
// (aluno escolhido), ao aluno do time e ao Usuário Padrão; o acesso aos dados é
// restrito pelas políticas do banco. O servidor carrega o período; o calendário (dia ou
// período) e os cards que reagem a ele ficam no cliente (StatusExplorer).
export async function StatusReport({
  studentId,
  basePath,
  searchParams,
  showWorkout: workoutEnabled = true,
  showDiet: dietEnabled = true,
  canMarkRest = false,
}: {
  studentId: string;
  basePath: string;
  searchParams: StatusSearchParams;
  // Telas ligadas. Uma tela desligada continua aparecendo se já tiver histórico (protocolos), só para consulta:
  // os dias com ela desligada (module_off_periods, 0046) não são avaliados.
  showWorkout?: boolean;
  showDiet?: boolean;
  // Só a própria pessoa (aluno do time ou Usuário Padrão) marca dia de descanso; o profissional só vê.
  canMarkRest?: boolean;
}) {
  const supabase = await createClient();
  const today = todayBR();
  const achievementsVisible = achievementsOpen((await cookies()).get(ACHIEVEMENTS_COOKIE)?.value);

  const [{ data }, off] = await Promise.all([
    supabase
      .from("protocols")
      .select("id, type, start_date, end_date, is_active")
      .eq("student_id", studentId)
      .order("start_date", { ascending: false }),
    loadOffRanges(supabase, studentId),
  ]);

  const periods = (data ?? []) as ProtocolPeriod[];
  const workoutPeriods = periods.filter((period) => period.type === "workout");
  const dietPeriods = periods.filter((period) => period.type === "diet");
  // Tela desligada (Configurações ou pelo profissional): quem já usou continua vendo o histórico dela
  // aqui, só para consulta. Quem nunca usou não vê a parte da tela desligada.
  const showWorkout = workoutEnabled || workoutPeriods.length > 0;
  const showDiet = dietEnabled || dietPeriods.length > 0;

  // Intervalo dos atalhos (?de=&ate=): vale para treino e alimentação e pode atravessar protocolos.
  const customRange =
    searchParams.de && searchParams.ate && isIsoDate(searchParams.de) && isIsoDate(searchParams.ate)
      ? clampRange(searchParams.de, searchParams.ate, today)
      : null;

  // Um protocolo só quando pedido (atalho "Protocolo atual" ou botão de um protocolo). O padrão é todo o
  // histórico: um protocolo novo não esconde os dias feitos antes dele.
  const protocolMode =
    !customRange && (searchParams.ver === "atual" || !!searchParams.treino || !!searchParams.alimentar);
  const historyMode = !customRange && !protocolMode;
  const allDays = !!customRange || historyMode;

  const workout = protocolMode && showWorkout ? pick(workoutPeriods, searchParams.treino) : null;
  const diet = protocolMode && showDiet ? pick(dietPeriods, searchParams.alimentar) : null;
  const activeWorkout = workoutPeriods.find((period) => period.is_active) ?? null;
  const activeDiet = dietPeriods.find((period) => period.is_active) ?? null;

  const workoutIds =
    allDays && showWorkout
      ? workoutPeriods.map((period) => period.id)
      : workout
        ? [workout.id]
        : [];
  const dietIds =
    allDays && showDiet ? dietPeriods.map((period) => period.id) : diet ? [diet.id] : [];

  // Resultado diário (dia de treino completo, calculado pelo banco) e dias de descanso marcados:
  // os mais recentes primeiro, que são os que o calendário mostra. Só interessam ao treino.
  const [workoutEntries, mealRows, scoresResult, restResult] = await Promise.all([
    loadWorkoutEntries(supabase, workoutIds),
    loadMealRows(supabase, dietIds),
    showWorkout
      ? supabase
          .from("daily_scores")
          .select("score_date")
          .eq("student_id", studentId)
          .eq("workout_done", true)
          .order("score_date", { ascending: false })
          .limit(1000)
      : null,
    showWorkout
      ? supabase
          .from("rest_days")
          .select("rest_date")
          .eq("student_id", studentId)
          .order("rest_date", { ascending: false })
          .limit(1000)
      : null,
  ]);
  const doneDates = (scoresResult?.data ?? []).map((row) => row.score_date);
  const restDates = (restResult?.data ?? []).map((row) => row.rest_date);

  const workoutStatus = customRange
    ? buildWorkoutRangeStatus(workoutPeriods, workoutEntries, customRange.from, customRange.to, off.workout)
    : historyMode
      ? showWorkout
        ? buildWorkoutHistoryStatus(workoutPeriods, workoutEntries, today, off.workout)
        : null
      : workout
        ? buildWorkoutStatus(workout, today, workoutEntries.get(workout.id) ?? [], off.workout)
        : null;
  const mealStatus = customRange
    ? buildMealRangeStatus(dietPeriods, mealRows, customRange.from, customRange.to, today, off.diet)
    : historyMode
      ? showDiet
        ? buildMealHistoryStatus(dietPeriods, mealRows, today, off.diet)
        : null
      : diet
        ? buildMealStatus(diet, today, mealRows.get(diet.id) ?? [], off.diet)
        : null;

  const presets: PeriodPreset[] = [
    { label: "Todo o histórico", href: basePath, active: historyMode },
    { label: "Protocolo atual", href: `${basePath}?ver=atual`, active: protocolMode },
    ...[7, 14, 30].map((days) => {
      const from = addDays(today, -(days - 1));
      return {
        label: `Últimos ${days} dias`,
        href: `${basePath}?de=${from}&ate=${today}`,
        active: customRange?.from === from && customRange.to === today,
      };
    }),
  ];
  const rangeDescription = customRange
    ? `De ${formatDate(customRange.from)} até ${formatDate(customRange.to)}`
    : null;
  // Todo o histórico: o texto fala do protocolo atual (o calendário mostra os anteriores também).
  const historyDescription = (active: ProtocolPeriod | null, count: number, kind: "de treino" | "alimentar") =>
    active
      ? `Protocolo atual de ${formatDate(active.start_date)} até ${formatDate(active.end_date)}`
      : count > 0
        ? `Nenhum protocolo ${kind} ativo. O calendário mostra os anteriores.`
        : `Nenhum protocolo ${kind} cadastrado.`;

  const hrefFor = (kind: "treino" | "alimentar") => (id: string) => {
    const params = new URLSearchParams();
    if (kind === "treino") {
      params.set("treino", id);
      if (diet) params.set("alimentar", diet.id);
    } else {
      params.set("alimentar", id);
      if (workout) params.set("treino", workout.id);
    }
    return `${basePath}?${params.toString()}`;
  };

  const workoutPanel: WorkoutPanel | null = showWorkout
    ? {
        description:
          rangeDescription ??
          (historyMode
            ? historyDescription(activeWorkout, workoutPeriods.length, "de treino")
            : workout
              ? `Período de ${formatDate(workout.start_date)} até ${formatDate(workout.end_date)}`
              : "Nenhum protocolo de treino cadastrado."),
        data:
          workoutStatus && (allDays ? workoutPeriods.length > 0 : !!workout)
            ? {
                range: workoutStatus.range,
                entries: Object.fromEntries(workoutStatus.entriesByDate),
                done: doneDates,
                rest: restDates,
              }
            : null,
        chips:
          !customRange && workoutPeriods.length > 1 ? (
            <PeriodChips periods={workoutPeriods} selectedId={workout?.id ?? ""} hrefFor={hrefFor("treino")} />
          ) : null,
        note: workoutStatus ? (
          <PeriodNote period={historyMode ? activeWorkout : workout} partial={workoutStatus.partial} today={today} />
        ) : null,
        off: off.workout,
      }
    : null;

  const dietPanel: DietPanel | null = showDiet
    ? {
        description:
          rangeDescription ??
          (historyMode
            ? historyDescription(activeDiet, dietPeriods.length, "alimentar")
            : diet
              ? `Período de ${formatDate(diet.start_date)} até ${formatDate(diet.end_date)}`
              : "Nenhum protocolo alimentar cadastrado."),
        data:
          mealStatus && (allDays ? dietPeriods.length > 0 : !!diet)
            ? { days: mealStatus.days, mealsPerDay: mealStatus.mealsPerDay }
            : null,
        chips:
          !customRange && dietPeriods.length > 1 ? (
            <PeriodChips periods={dietPeriods} selectedId={diet?.id ?? ""} hrefFor={hrefFor("alimentar")} />
          ) : null,
        note: mealStatus ? (
          <PeriodNote period={historyMode ? activeDiet : diet} partial={mealStatus.partial} today={today} />
        ) : null,
        off: off.diet,
      }
    : null;

  return (
    <div className="flex flex-col gap-6">
      {visibleSealLines(showWorkout, showDiet).length > 0 && (
        // O cartão aparece junto com a tela; o conteúdo chega depois no espaço reservado (sem empurrar
        // o calendário). Minimizado (escolha deste aparelho), os dados nem são buscados.
        <AchievementsCard initialOpen={achievementsVisible}>
          {achievementsVisible ? (
            <Suspense fallback={<AchievementsSkeleton />}>
              <AchievementsPanel studentId={studentId} showWorkout={showWorkout} showDiet={showDiet} />
            </Suspense>
          ) : null}
        </AchievementsCard>
      )}

      <StatusExplorer
        // A seleção recomeça quando o período (atalho ou protocolo) muda.
        key={customRange ? `${customRange.from}|${customRange.to}` : historyMode ? "historico" : `${workout?.id}|${diet?.id}`}
        today={today}
        studentId={studentId}
        canMarkRest={canMarkRest}
        presets={presets}
        workout={workoutPanel}
        diet={dietPanel}
      />
    </div>
  );
}
