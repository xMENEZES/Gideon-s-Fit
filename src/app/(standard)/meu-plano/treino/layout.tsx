import { redirect } from "next/navigation";
import { getOwnPlan } from "@/lib/team/solo";

// Treino desligado em Configurações > Opções de Uso: a tela (e as subtelas) somem; os dados continuam guardados.
export default async function MeuTreinoLayout({ children }: { children: React.ReactNode }) {
  const plan = await getOwnPlan();
  if (plan && !plan.workout) redirect(plan.diet ? "/meu-plano/dieta" : "/meu-plano/status");
  return children;
}
