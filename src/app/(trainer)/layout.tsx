import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth/session";
import { ONBOARDING_PATH, roleHome } from "@/lib/auth/roles";
import { MODULES_PATH, hasAnyModule, needsModuleChoice, ownPlanHome } from "@/lib/modules";
import { getOwnPlan } from "@/lib/team/solo";
import { TopBar } from "@/components/shared/top-bar";
import { BottomNav, TabTransition } from "@/components/shared/bottom-nav";
import { TrainerTopLinks, trainerBottomItems } from "@/components/shared/trainer-nav";

export default async function TrainerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getProfile();
  if (!profile) redirect("/login");

  if (!profile.onboarded) redirect(ONBOARDING_PATH);
  if (profile.role !== "trainer") redirect(roleHome(profile.role));
  if (needsModuleChoice(profile)) redirect(MODULES_PATH);

  // "Meu plano" só aparece quando o profissional ligou Treino ou Dieta para si mesmo.
  const ownPlan = await getOwnPlan();
  const ownPlanHref = ownPlan && hasAnyModule(ownPlan) ? ownPlanHome(ownPlan) : null;
  const navItems = trainerBottomItems(ownPlanHref);

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* No celular o menu vai para a barra de baixo (BottomNav); aqui ficam os links das telas largas. */}
      <TopBar fullName={profile.full_name} homeHref="/dashboard">
        <TrainerTopLinks ownPlanHref={ownPlanHref} />
      </TopBar>
      <main className="flex-1 px-3 py-6 sm:px-10 sm:py-8">
        <TabTransition basePath="" items={navItems}>
          {children}
        </TabTransition>
      </main>
      <BottomNav basePath="" items={navItems} />
    </div>
  );
}
