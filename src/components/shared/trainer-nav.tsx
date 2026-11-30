import { Suspense } from "react";
import { BellRing, HeartPulse, LayoutTemplate, MessageSquareQuote, Trophy, Users } from "lucide-react";
import { NavLink } from "@/components/shared/nav-link";
import type { BottomNavItem } from "@/components/shared/bottom-nav";
import { AlertsBadge, PendingRequestsBadge } from "@/components/shared/trainer-nav-badges";

// Menu do profissional, usado na área dele (/dashboard) e no plano próprio (/meu-plano) quando ele usa o
// app para o próprio treino/dieta. `ownPlanHref` só vem quando o plano próprio está ligado.
export function TrainerTopLinks({ ownPlanHref }: { ownPlanHref: string | null }) {
  return (
    <>
      <NavLink href="/dashboard" exact alsoActiveFor={["/dashboard/alunos"]}>
        <Users className="hidden size-4 sm:block" />
        Alunos
        <Suspense fallback={null}>
          <PendingRequestsBadge />
        </Suspense>
      </NavLink>
      <NavLink href="/dashboard/modelos">
        <LayoutTemplate className="hidden size-4 sm:block" />
        Modelos
      </NavLink>
      <NavLink href="/dashboard/mensagens">
        <MessageSquareQuote className="hidden size-4 sm:block" />
        Mensagens
      </NavLink>
      <NavLink href="/dashboard/ranking">
        <Trophy className="hidden size-4 sm:block" />
        Ranking
      </NavLink>
      <NavLink href="/dashboard/alertas">
        <BellRing className="hidden size-4 sm:block" />
        Alertas
        <Suspense fallback={null}>
          <AlertsBadge />
        </Suspense>
      </NavLink>
      {ownPlanHref && (
        <NavLink href={ownPlanHref} alsoActiveFor={["/meu-plano"]}>
          <HeartPulse className="hidden size-4 sm:block" />
          Meu plano
        </NavLink>
      )}
    </>
  );
}

export function trainerBottomItems(ownPlanHref: string | null): BottomNavItem[] {
  const items: BottomNavItem[] = [
    {
      href: "/dashboard",
      label: "Alunos",
      icon: "alunos",
      exact: true,
      alsoActiveFor: ["/dashboard/alunos"],
      badge: (
        <Suspense fallback={null}>
          <PendingRequestsBadge />
        </Suspense>
      ),
    },
    { href: "/dashboard/modelos", label: "Modelos", icon: "modelos" },
    { href: "/dashboard/mensagens", label: "Mensagens", icon: "mensagens" },
    { href: "/dashboard/ranking", label: "Ranking", icon: "ranking" },
    {
      href: "/dashboard/alertas",
      label: "Alertas",
      icon: "alertas",
      badge: (
        <Suspense fallback={null}>
          <AlertsBadge />
        </Suspense>
      ),
    },
  ];
  if (ownPlanHref) {
    items.push({ href: ownPlanHref, label: "Meu plano", icon: "plano", alsoActiveFor: ["/meu-plano"] });
  }
  return items;
}
