import { redirect } from "next/navigation";
import { getOwnPlan } from "@/lib/team/solo";
import { ownPlanHome } from "@/lib/modules";

export default async function MeuPlanoPage() {
  const plan = await getOwnPlan();
  redirect(plan ? ownPlanHome(plan) : "/meu-plano/treino");
}
