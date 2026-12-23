import { getOwnPlan } from "@/lib/team/solo";
import { StatusReport, type StatusSearchParams } from "@/components/shared/status-report";

export default async function MeuStatusPage({
  searchParams,
}: {
  searchParams: Promise<StatusSearchParams>;
}) {
  const plan = await getOwnPlan();
  if (!plan) {
    return (
      <p className="py-12 text-center text-muted-foreground">
        Não foi possível carregar o seu status. Tente novamente.
      </p>
    );
  }

  // Só mostra o que a pessoa usa (Configurações > Opções de uso).
  return (
    <StatusReport
      studentId={plan.id}
      basePath="/meu-plano/status"
      searchParams={await searchParams}
      showWorkout={plan.workout}
      showDiet={plan.diet}
      canMarkRest
    />
  );
}
