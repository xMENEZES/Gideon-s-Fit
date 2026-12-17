import { redirect } from "next/navigation";
import { getOwnPlan } from "@/lib/team/solo";

// Dieta desligada em Configurações > Opções de Uso: a tela (e as subtelas) somem; os dados continuam guardados.
export default async function MinhaDietaLayout({ children }: { children: React.ReactNode }) {
  const plan = await getOwnPlan();
  if (plan && !plan.diet) redirect(plan.workout ? "/meu-plano/treino" : "/meu-plano/status");
  return children;
}
