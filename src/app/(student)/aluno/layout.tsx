import { getOwnTeamStudent } from "@/lib/data/students";
import { getRankingState } from "@/lib/data/ranking";
import { SectionTabs } from "@/components/shared/section-tabs";
import { BottomNav, TabTransition, type BottomNavItem } from "@/components/shared/bottom-nav";

type Tab = { href: string; label: string; nav: string; icon: BottomNavItem["icon"] };

export default async function AlunoLayout({ children }: { children: React.ReactNode }) {
  // As duas consultas não dependem uma da outra: rodam juntas.
  const [student, ranking] = await Promise.all([getOwnTeamStudent(), getRankingState()]);

  const tabs = [
    (student?.has_workout ?? true) && { href: "/treino", label: "Treino", nav: "Treino", icon: "treino" },
    (student?.has_diet ?? true) && { href: "/dieta", label: "Dieta", nav: "Dieta", icon: "dieta" },
    { href: "/status", label: "Status", nav: "Status", icon: "status" },
    // A aba só existe quando o profissional ligou o ranking do time.
    ranking?.enabled && { href: "/ranking", label: "Ranking", nav: "Ranking", icon: "ranking" },
    { href: "/time", label: "Time", nav: "Time", icon: "time" },
  ].filter((tab): tab is Tab => Boolean(tab));
  const navItems: BottomNavItem[] = tabs.map(({ href, nav, icon }) => ({ href, label: nav, icon }));

  return (
    <div className="flex flex-col gap-6">
      <SectionTabs
        desktopOnly
        basePath="/aluno"
        items={tabs.map(({ href, label }) => ({ href, label }))}
      />
      <TabTransition basePath="/aluno" items={navItems}>
        {children}
      </TabTransition>
      <BottomNav basePath="/aluno" items={navItems} />
    </div>
  );
}
