"use client";

import { useEffect, useRef } from "react";
import { Check, ChevronsRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { VideoEmbed } from "@/components/shared/video-embed";
import { LoadHistoryDialog } from "@/components/shared/load-history-dialog";
import { AddLoadLogDialog } from "@/components/shared/add-load-log-dialog";
import { AddCardioLogDialog } from "@/components/shared/add-cardio-log-dialog";
import { CardioHistoryDialog } from "@/components/shared/cardio-history-dialog";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import dynamic from "next/dynamic";
import { RestTimer } from "@/components/shared/rest-timer";
import { deleteExercise } from "@/lib/actions/workouts";
import { formatCardioAmount } from "@/lib/cardio";
import { isLoadEquipment, lastEquipment } from "@/lib/equipment";
import { latestLog } from "@/lib/load-log-edit";
import { formatKg } from "@/lib/load-format";
import type { ExerciseKind } from "@/lib/types/database.types";
import { cn } from "@/lib/utils";

// Diálogo de montagem: só aparece nas telas de edição. Carregado à parte, não pesa no treino do dia.
const EditExerciseDialog = dynamic(() =>
  import("@/components/shared/edit-exercise-dialog").then((m) => m.EditExerciseDialog)
);

export type ExerciseWithLogs = {
  id: string;
  name: string;
  kind: ExerciseKind;
  sets: number | null;
  reps: string | null;
  // Nulo = sem descanso definido: não mostra o selo nem o cronômetro.
  rest_seconds: number | null;
  recommended_load_kg: number | null;
  target_minutes: number | null;
  target_distance_km: number | null;
  video_url: string | null;
  notes: string | null;
  // Tipo do treino (etiqueta livre: Força, Resistência, Funcional...).
  category: string | null;
  exercise_load_logs: {
    // Só a tela do dia busca o id e os detalhes: servem para editar e apagar o registro.
    id?: string;
    reps_done?: number | null;
    reps_text?: string | null;
    sets_done?: number | null;
    logged_at: string;
    weight_kg: number | null;
    weight_text?: string | null;
    // Só as telas de registro buscam estes dois: servem para sugerir o último equipamento.
    equipment?: string | null;
    created_at?: string | null;
    duration_minutes: number | null;
    distance_km: number | null;
  }[];
};

export function ExerciseCard({
  exercise,
  studentId,
  editable,
  canLog,
  today,
  current = false,
}: {
  exercise: ExerciseWithLogs;
  studentId: string;
  editable: boolean;
  // Quem treina registra carga (ou a sessão de cardio) e usa o timer. Por padrão é quem NÃO
  // edita o plano (o aluno); no plano próprio a mesma pessoa edita e treina.
  canLog?: boolean;
  // Quando informado (telas diárias), mostra o selo "Registrado hoje" se houver registro nessa data.
  today?: string;
  // Exercício da vez no treino do dia (o primeiro ainda sem registro hoje): fica em destaque.
  current?: boolean;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const wasCurrent = useRef(current);
  // Quando o destaque chega a este card depois de um registro (não na abertura da tela), rola até ele.
  useEffect(() => {
    if (current && !wasCurrent.current && cardRef.current) {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      cardRef.current.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    }
    wasCurrent.current = current;
  }, [current]);

  const logging = canLog ?? !editable;
  const isCardio = exercise.kind === "cardio";
  const loggedToday = !!today && exercise.exercise_load_logs.some((log) => log.logged_at === today);

  const strengthLogs = exercise.exercise_load_logs.flatMap((log) =>
    log.weight_kg == null ? [] : [{ ...log, weight_kg: log.weight_kg }]
  );
  const cardioLogs = exercise.exercise_load_logs.filter((log) => log.weight_kg == null);
  const latestStrength = latestLog(strengthLogs);

  return (
    <div
      ref={cardRef}
      aria-current={current ? "step" : undefined}
      className={cn(
        "flex scroll-mt-24 flex-col gap-3 rounded-lg border border-border p-4 transition-colors",
        current && "border-primary-ink bg-accent/40 ring-2 ring-primary-ink/30"
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{exercise.name}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {current && (
              <Badge className="gap-1 bg-primary-ink text-background">
                <ChevronsRight className="size-3" />
                Exercício atual
              </Badge>
            )}
            {exercise.category && <Badge variant="outline">{exercise.category}</Badge>}
            {isCardio ? (
              <>
                {!exercise.category && <Badge variant="outline">Cardio</Badge>}
                <Badge variant="secondary">
                  {formatCardioAmount(exercise.target_minutes, exercise.target_distance_km)}
                </Badge>
              </>
            ) : (
              <>
                <Badge variant="secondary">{exercise.sets} séries</Badge>
                <Badge variant="secondary">{exercise.reps} reps</Badge>
                {exercise.rest_seconds != null && (
                  <Badge variant="secondary">{exercise.rest_seconds} s de descanso</Badge>
                )}
                {exercise.recommended_load_kg != null && (
                  <Badge variant="secondary">Carga sugerida: {formatKg(exercise.recommended_load_kg)} kg</Badge>
                )}
              </>
            )}
            {loggedToday && (
              <Badge variant="outline" className="gap-1 border-primary-ink text-primary-ink">
                <Check className="size-3" />
                Registrado hoje
              </Badge>
            )}
            {isCardio ? (
              <CardioHistoryDialog exerciseName={exercise.name} logs={cardioLogs} />
            ) : (
              logging && latestStrength?.id ? (
              // Balão da carga atual com o lápis dentro: o valor abre o histórico e o lápis corrige (ou
              // apaga) o registro mais recente. Só para quem treina.
              <span className="inline-flex h-5 shrink-0 items-center overflow-hidden whitespace-nowrap rounded-4xl bg-primary text-xs font-medium text-primary-foreground">
                <LoadHistoryDialog exerciseName={exercise.name} logs={strengthLogs} inPill />
                {(
                  <AddLoadLogDialog
                    studentId={studentId}
                    exerciseId={exercise.id}
                    plannedSets={exercise.sets}
                    editing={{
                      logId: latestStrength.id,
                      date: latestStrength.logged_at,
                      weight: latestStrength.weight_text ?? String(latestStrength.weight_kg),
                      reps:
                        latestStrength.reps_text ??
                        (latestStrength.reps_done != null ? String(latestStrength.reps_done) : ""),
                      sets: latestStrength.sets_done ?? null,
                      equipment: isLoadEquipment(latestStrength.equipment) ? latestStrength.equipment : null,
                    }}
                  />
                )}
              </span>
              ) : (
                <LoadHistoryDialog exerciseName={exercise.name} logs={strengthLogs} />
              )
            )}
          </div>
        </div>
        {editable && (
          <div className="flex shrink-0 items-center gap-1">
            <EditExerciseDialog studentId={studentId} exercise={exercise} />
            <ConfirmDeleteButton
              confirmMessage={`Excluir o exercício "${exercise.name}"?`}
              action={() => deleteExercise(studentId, exercise.id)}
            />
          </div>
        )}
      </div>

      {exercise.notes && <p className="text-sm text-muted-foreground">{exercise.notes}</p>}
      {exercise.video_url && <VideoEmbed url={exercise.video_url} />}

      {logging && (
        <div className="flex flex-col gap-2">
          {isCardio ? (
            <AddCardioLogDialog studentId={studentId} exerciseId={exercise.id} />
          ) : (
            <>
              {exercise.rest_seconds != null && (
                <RestTimer seconds={exercise.rest_seconds} label={exercise.name} />
              )}
              <AddLoadLogDialog
                studentId={studentId}
                exerciseId={exercise.id}
                plannedSets={exercise.sets}
                defaultEquipment={lastEquipment(exercise.exercise_load_logs)}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}
