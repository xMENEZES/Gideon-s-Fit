import { getProfile } from "@/lib/auth/session";
import { getOwnPlan } from "@/lib/team/solo";
import { SectionTabs } from "@/components/shared/section-tabs";
import { BottomNav, TabTransition, type BottomNavItem } from "@/components/shared/bottom-nav";

type Tab = { href: string; label: string; nav: string; icon: BottomNavItem["icon"] };

// Abas do plano próprio conforme a escolha de telas (Configurações > Opções de uso). Status sempre aparece.
// Usuário Padrão tem "Entrar no time"; o profissional tem, no celular, o atalho de volta para os alunos.
export default async function MeuPlanoLayout({ children }: { children: React.ReactNode }) {
  const [profile, plan] = await Promise.all([getProfile(), getOwnPlan()]);
  const isTrainer = profile?.role === "trainer";

  const tabs = [
    (plan?.workout ?? true) && { href: "/meu-plano/treino", label: "Treino", nav: "Treino", icon: "treino" },
    (plan?.diet ?? true) && { href: "/meu-plano/dieta", label: "Dieta", nav: "Dieta", icon: "dieta" },
    { href: "/meu-plano/status", label: "Status", nav: "Status", icon: "status" },
    !isTrainer && { href: "/meu-plano/time", label: "Entrar no time", nav: "Time", icon: "time" },
  ].filter((tab): tab is Tab => Boolean(tab));

  const bottom: BottomNavItem[] = tabs.map(({ href, nav, icon }) => ({ href, label: nav, icon }));
  if (isTrainer) bottom.push({ href: "/dashboard", label: "Alunos", icon: "alunos" });

  return (
    <div className="flex flex-col gap-6">
      <SectionTabs desktopOnly basePath="" items={tabs.map(({ href, label }) => ({ href, label }))} />
      <TabTransition basePath="" items={bottom}>
        {children}
      </TabTransition>
      <BottomNav basePath="" items={bottom} />
    </div>
  );
}
