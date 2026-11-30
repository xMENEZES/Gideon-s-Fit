import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth/session";
import { ONBOARDING_PATH, roleHome } from "@/lib/auth/roles";
import { MODULES_PATH, hasAnyModule, needsModuleChoice, ownPlanHome } from "@/lib/modules";
import { getOwnPlan } from "@/lib/team/solo";
import { TopBar } from "@/components/shared/top-bar";
import { TrainerTopLinks } from "@/components/shared/trainer-nav";

// Área do plano próprio ("Meu plano"): do Usuário Padrão e, quando ele liga Treino ou Dieta para si
// mesmo, também do profissional (com o menu dele no topo).
export default async function StandardAreaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  if (!profile.onboarded) redirect(ONBOARDING_PATH);
  if (profile.role !== "standard" && profile.role !== "trainer") redirect(roleHome(profile.role));
  if (needsModuleChoice(profile)) redirect(MODULES_PATH);

  if (profile.role === "trainer") {
    const ownPlan = await getOwnPlan();
    if (!ownPlan || !hasAnyModule(ownPlan)) redirect("/dashboard");
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <TopBar fullName={profile.full_name} homeHref="/dashboard">
          <TrainerTopLinks ownPlanHref={ownPlanHome(ownPlan)} />
        </TopBar>
        <main className="flex-1 px-3 py-6 sm:px-10 sm:py-8">{children}</main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopBar fullName={profile.full_name} homeHref="/meu-plano/treino" />
      <main className="flex-1 px-3 py-6 sm:px-10 sm:py-8">{children}</main>
    </div>
  );
}
