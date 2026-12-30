import { createClient } from "@/lib/supabase/server";
import { getSoloStudentId } from "@/lib/team/solo";
import { loadActiveDiet } from "@/lib/data/protocols";
import { AddMealDialog } from "@/components/shared/add-meal-dialog";
import { DietDayTracker } from "@/components/shared/diet-day-tracker";
import { addDays, todayBR } from "@/lib/dates";
import { ProtocolHeader } from "@/components/shared/protocol-header";
import { DietStartOptions } from "@/components/shared/diet-start-options";
import { BackToTodayLink } from "@/components/shared/back-to-today-link";
import { hasDietContent } from "@/lib/today";

export default async function MinhaDietaEditarPage() {
  const studentId = await getSoloStudentId();
  if (!studentId) {
    return (
      <p className="py-12 text-center text-muted-foreground">
        Não foi possível carregar o seu plano. Tente novamente.
      </p>
    );
  }

  // Protocolo, refeições, opções, alimentos e os registros dos últimos dias, numa só consulta.
  const supabase = await createClient();
  const today = todayBR();
  const { protocol, meals, logs, failed } = await loadActiveDiet(supabase, studentId, {
    from: addDays(today, -3),
    to: today,
  });
  // Dieta vazia (sem protocolo, ou com protocolo e sem refeições): o bloco "Como você quer começar?"
  // aparece e o topo esconde os botões que ele já oferece.
  const showStart = !protocol || (!failed && !meals?.length);

  return (
    <div className="flex flex-col gap-4">
      {protocol && hasDietContent(meals) && (
        <BackToTodayLink href="/meu-plano/dieta" label="Ver alimentação de hoje" />
      )}
      <ProtocolHeader
        studentId={studentId}
        type="diet"
        protocol={protocol}
        historyHref="/meu-plano/dieta/historico"
        statusHref="/meu-plano/status"
        editable
        startOptionsShown={showStart}
      />

      {!protocol ? (
        <DietStartOptions studentId={studentId} ownPlan protocolId={null} />
      ) : (
        <>
          {!showStart && (
            <div className="flex justify-end">
              <AddMealDialog studentId={studentId} protocolId={protocol.id} />
            </div>
          )}

          {failed ? (
            <p className="py-12 text-center text-muted-foreground">
              Não foi possível carregar as refeições. Atualize a página para tentar de novo.
            </p>
          ) : !meals?.length ? (
            <DietStartOptions studentId={studentId} ownPlan protocolId={protocol.id} />
          ) : (
            <DietDayTracker
              meals={meals}
              studentId={studentId}
              startDate={protocol.start_date}
              today={today}
              initialLogs={logs}
              editable
            />
          )}
        </>
      )}
    </div>
  );
}
