import { createClient } from "@/lib/supabase/server";
import { getSoloStudentId } from "@/lib/team/solo";
import { loadActiveWorkout } from "@/lib/data/protocols";
import { AddWorkoutDayDialog } from "@/components/shared/add-workout-day-dialog";
import { WorkoutDaysTabs } from "@/components/shared/workout-days-tabs";
import { ProtocolHeader } from "@/components/shared/protocol-header";
import { BackToTodayLink } from "@/components/shared/back-to-today-link";
import { hasWorkoutContent } from "@/lib/today";
import { GenerateWorkoutButton } from "@/components/shared/generate-workout-button";
import { WorkoutStartOptions } from "@/components/shared/workout-start-options";

export default async function MeuTreinoEditarPage() {
  const studentId = await getSoloStudentId();
  if (!studentId) {
    return (
      <p className="py-12 text-center text-muted-foreground">
        Não foi possível carregar o seu plano. Tente novamente.
      </p>
    );
  }

  const supabase = await createClient();
  const { protocol, days, failed } = await loadActiveWorkout(supabase, studentId);
  // Treino vazio (sem protocolo, ou com protocolo e sem dias): o bloco "Como você quer começar?" aparece
  // e o topo esconde os botões que ele já oferece.
  const showStart = !protocol || (!failed && !days?.length);

  return (
    <div className="flex flex-col gap-4">
      {protocol && hasWorkoutContent(days) && (
        <BackToTodayLink href="/meu-plano/treino" label="Ver treino de hoje" />
      )}
      <ProtocolHeader
        studentId={studentId}
        type="workout"
        protocol={protocol}
        historyHref="/meu-plano/treino/historico"
        statusHref="/meu-plano/status"
        editable
        extraActions={showStart ? null : <GenerateWorkoutButton />}
        startOptionsShown={showStart}
      />

      {!protocol ? (
        <WorkoutStartOptions studentId={studentId} ownPlan protocolId={null} />
      ) : (
        <>
          {!showStart && (
            <div className="flex justify-end">
              <AddWorkoutDayDialog studentId={studentId} protocolId={protocol.id} />
            </div>
          )}

          {failed ? (
            <p className="py-12 text-center text-muted-foreground">
              Não foi possível carregar o treino. Atualize a página para tentar de novo.
            </p>
          ) : !days?.length ? (
            <WorkoutStartOptions studentId={studentId} ownPlan protocolId={protocol.id} />
          ) : (
            <WorkoutDaysTabs days={days} studentId={studentId} editable canLog />
          )}
        </>
      )}
    </div>
  );
}
