"use client";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { LoadChart } from "@/components/shared/load-chart";
import { AddLoadLogDialog } from "@/components/shared/add-load-log-dialog";
import { ConfirmDeleteButton } from "@/components/shared/confirm-delete-button";
import { deleteLoadLog } from "@/lib/actions/workouts";
import { formatChartDate } from "@/lib/load-chart-data";
import { describeWorkoutSet } from "@/lib/status";
import { isLoadEquipment } from "@/lib/equipment";
import { canChangeLog } from "@/lib/load-log-edit";

const MAX_POINTS = 7;
const MAX_ROWS = 10;

export type LoadHistoryEntry = {
  // Presente só na tela do dia (quem registra): permite editar e apagar.
  id?: string;
  logged_at: string;
  created_at?: string | null;
  weight_kg: number;
  weight_text?: string | null;
  reps_done?: number | null;
  reps_text?: string | null;
  sets_done?: number | null;
  equipment?: string | null;
};

export function LoadHistoryDialog({
  exerciseName,
  logs,
  edit,
}: {
  exerciseName: string;
  logs: LoadHistoryEntry[];
  // Quem registrou pode corrigir e apagar os próprios registros (o profissional só vê).
  edit?: { studentId: string; exerciseId: string; plannedSets?: number | null };
}) {
  const sorted = [...logs].sort(
    (a, b) => a.logged_at.localeCompare(b.logged_at) || (a.created_at ?? "").localeCompare(b.created_at ?? "")
  );
  const lastLog = sorted.at(-1);
  if (!lastLog) return null;
  const recent = sorted.slice(-MAX_POINTS);
  const rows = [...sorted].reverse().slice(0, MAX_ROWS);

  return (
    <Dialog>
      <DialogTrigger
        nativeButton={false}
        render={
          <Badge className="cursor-pointer hover:opacity-80" title="Ver histórico de carga" />
        }
      >
        {lastLog.weight_text ?? lastLog.weight_kg} kg atual
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Histórico de carga — {exerciseName}</DialogTitle>
        </DialogHeader>
        {sorted.length > 1 ? (
          <>
            <p className="-mt-2 text-xs text-muted-foreground">Carga em kg em cada dia treinado.</p>
            <LoadChart logs={recent} />
            {sorted.length > MAX_POINTS && (
              <p className="text-xs text-muted-foreground">
                Mostrando os {MAX_POINTS} registros mais recentes de {sorted.length}.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Registre mais cargas para ver a evolução ao longo do tempo.
          </p>
        )}

        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium">Registros</p>
          <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
            {rows.map((log, index) => (
              <li key={log.id ?? `${log.logged_at}-${index}`} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                <span className="w-11 shrink-0 tabular-nums text-muted-foreground">{formatChartDate(log.logged_at)}</span>
                <span className="min-w-0 flex-1">
                  {describeWorkoutSet({
                    date: log.logged_at,
                    day: "",
                    exercise: "",
                    weight_kg: log.weight_kg,
                    weight_text: log.weight_text ?? null,
                    reps_done: log.reps_done ?? null,
                    reps_text: log.reps_text ?? null,
                    sets_done: log.sets_done ?? null,
                    equipment: log.equipment ?? null,
                    duration_minutes: null,
                    distance_km: null,
                  })}
                </span>
                {/* Só o último treino do exercício pode ser corrigido ou apagado; o resto é só consulta. */}
                {edit && log.id && canChangeLog(log, sorted) && (
                  <span className="flex shrink-0 items-center">
                    <AddLoadLogDialog
                      studentId={edit.studentId}
                      exerciseId={edit.exerciseId}
                      plannedSets={edit.plannedSets}
                      editing={{
                        logId: log.id,
                        date: log.logged_at,
                        weight: log.weight_text ?? String(log.weight_kg),
                        reps: log.reps_text ?? (log.reps_done != null ? String(log.reps_done) : ""),
                        sets: log.sets_done ?? null,
                        equipment: isLoadEquipment(log.equipment) ? log.equipment : null,
                      }}
                    />
                    <ConfirmDeleteButton
                      confirmMessage={`Apagar o registro de ${formatChartDate(log.logged_at)}? Isso não pode ser desfeito.`}
                      action={() => deleteLoadLog(edit.studentId, log.id!)}
                    />
                  </span>
                )}
              </li>
            ))}
          </ul>
          {sorted.length > MAX_ROWS && (
            <p className="text-xs text-muted-foreground">
              Mostrando os {MAX_ROWS} registros mais recentes de {sorted.length}.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
