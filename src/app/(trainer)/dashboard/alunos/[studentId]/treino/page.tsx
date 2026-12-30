import { createClient } from "@/lib/supabase/server";
import { AddWorkoutDayDialog } from "@/components/shared/add-workout-day-dialog";
import { WorkoutDaysTabs } from "@/components/shared/workout-days-tabs";
import { ProtocolHeader } from "@/components/shared/protocol-header";
import { SaveAsTemplateDialog } from "@/components/shared/template-dialogs";
import { loadActiveWorkout } from "@/lib/data/protocols";
import { loadProtocolSources } from "@/lib/protocol-sources";
import { WorkoutStartOptions } from "@/components/shared/workout-start-options";

export default async function TreinoPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;
  const supabase = await createClient();

  // Protocolo com os dias e as opções de "novo protocolo" buscados ao mesmo tempo.
  const [{ protocol, days, failed }, sources] = await Promise.all([
    loadActiveWorkout(supabase, studentId),
    loadProtocolSources(supabase, studentId, "workout"),
  ]);
  // Treino vazio (sem protocolo, ou com protocolo e sem dias): o bloco "Como você quer começar?" aparece
  // e o topo esconde os botões que ele já oferece.
  const showStart = !protocol || (!failed && !days?.length);

  return (
    <div className="flex flex-col gap-4">
      <ProtocolHeader
        studentId={studentId}
        type="workout"
        protocol={protocol}
        historyHref={`/dashboard/alunos/${studentId}/treino/historico`}
        statusHref={`/dashboard/alunos/${studentId}/status`}
        editable
        templates={sources.templates}
        sourceStudents={sources.sourceStudents}
        extraActions={protocol ? <SaveAsTemplateDialog protocolId={protocol.id} /> : null}
        startOptionsShown={showStart}
      />

      {!protocol ? (
        <WorkoutStartOptions
          studentId={studentId}
          ownPlan={false}
          protocolId={null}
          templates={sources.templates}
          sourceStudents={sources.sourceStudents}
        />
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
            <WorkoutStartOptions studentId={studentId} ownPlan={false} protocolId={protocol.id} />
          ) : (
            <WorkoutDaysTabs days={days} studentId={studentId} editable />
          )}
        </>
      )}
    </div>
  );
}
