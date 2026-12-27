"use client";

import { ViewTransition, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BellRing,
  ChartNoAxesColumn,
  Dumbbell,
  HeartPulse,
  LayoutTemplate,
  MessageSquareQuote,
  Trophy,
  Users,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { isNavActive } from "@/lib/nav";
import { startsOnBlockedArea, swipeDirection, targetTab } from "@/lib/swipe-nav";
import { cn } from "@/lib/utils";

export type BottomNavIcon =
  | "treino"
  | "dieta"
  | "status"
  | "ranking"
  | "time"
  | "alunos"
  | "modelos"
  | "mensagens"
  | "alertas"
  | "plano";
export type BottomNavItem = {
  href: string;
  label: string;
  icon: BottomNavIcon;
  // `exact` e `alsoActiveFor` valem como no NavLink (ex.: "Alunos" é "/dashboard" e a ficha do aluno).
  exact?: boolean;
  alsoActiveFor?: string[];
  // Bolinha de contagem sobre o ícone (carregada em segundo plano pelo servidor).
  badge?: React.ReactNode;
};

// Ícones por nome: um componente não atravessa do servidor (layout) para o cliente.
const ICONS: Record<BottomNavIcon, LucideIcon> = {
  treino: Dumbbell,
  dieta: Utensils,
  status: ChartNoAxesColumn,
  ranking: Trophy,
  time: Users,
  alunos: Users,
  modelos: LayoutTemplate,
  mensagens: MessageSquareQuote,
  alertas: BellRing,
  plano: HeartPulse,
};

// Quanto a tela precisa rolar de uma vez para a barra reagir (ignora tremidas do dedo).
const SCROLL_STEP = 8;

// Índice da aba da tela atual (-1 quando a tela não é de nenhuma aba).
function activeTabIndex(pathname: string, basePath: string, items: BottomNavItem[]) {
  return items.findIndex((item) =>
    isNavActive(pathname, `${basePath}${item.href}`, { exact: item.exact, alsoActiveFor: item.alsoActiveFor })
  );
}

// Direção da animação da troca de tela: para a direita no menu = avançar.
function directionTypes(from: number, to: number) {
  return [to > from ? "nav-forward" : "nav-back"];
}

const DIRECTIONAL = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" };

// Conteúdo das telas com abas: na troca de aba (toque no menu ou deslizar) a tela nova entra
// deslizando de leve na direção da navegação (CSS em globals.css). Navegações dentro da mesma aba,
// recarregamentos e o voltar do navegador não animam.
export function TabTransition({
  basePath,
  items,
  children,
}: {
  basePath: string;
  items: BottomNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const index = activeTabIndex(pathname, basePath, items);
  return (
    <ViewTransition key={index < 0 ? "fora" : items[index].href} enter={DIRECTIONAL} exit={DIRECTIONAL} default="none">
      <div className="flex flex-col gap-6">{children}</div>
    </ViewTransition>
  );
}

// Menu do celular: uma cápsula flutuante, solta das bordas, em que só a aba ativa mostra o nome
// (o destaque desliza para a aba tocada). Ao rolar para baixo some (para dar espaço ao conteúdo) e
// ao rolar para cima volta; no topo da página sempre aparece. Deslizar o dedo para os lados troca
// de aba (regras em lib/swipe-nav.ts). Só existe no celular (sm:hidden).
export function BottomNav({ basePath, items }: { basePath: string; items: BottomNavItem[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  // Aba tocada enquanto a tela nova carrega: o destaque já vai para ela, sem esperar.
  const [pending, setPending] = useState<{ index: number; from: string } | null>(null);
  const lastY = useRef(0);
  const routeIndex = activeTabIndex(pathname, basePath, items);
  const activeIndex = pending && pending.from === pathname ? pending.index : routeIndex;

  useEffect(() => {
    lastY.current = window.scrollY;
    function onScroll() {
      const y = Math.max(window.scrollY, 0);
      const delta = y - lastY.current;
      if (y < SCROLL_STEP) {
        setHidden(false);
        lastY.current = y;
      } else if (delta > SCROLL_STEP) {
        setHidden(true);
        lastY.current = y;
      } else if (delta < -SCROLL_STEP) {
        setHidden(false);
        lastY.current = y;
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Deslizar para trocar de aba (só no celular, com a tela sem janela aberta).
  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 639px)");
    let start: { x: number; y: number; time: number } | null = null;

    function onStart(event: TouchEvent) {
      start = null;
      if (!mobile.matches || event.touches.length !== 1) return;
      const touch = event.touches[0];
      if (startsOnBlockedArea(event.target, touch.clientX, window.innerWidth)) return;
      if (document.querySelector("[role=\"dialog\"]")) return;
      start = { x: touch.clientX, y: touch.clientY, time: Date.now() };
    }

    function onEnd(event: TouchEvent) {
      if (!start) return;
      const touch = event.changedTouches[0];
      const direction = swipeDirection(
        touch.clientX - start.x,
        touch.clientY - start.y,
        window.innerWidth,
        Date.now() - start.time
      );
      start = null;
      if (window.getSelection()?.toString()) return;
      const current = activeTabIndex(window.location.pathname, basePath, items);
      const target = targetTab(current, direction, items.length);
      if (target === null) return;
      setPending({ index: target, from: window.location.pathname });
      router.push(`${basePath}${items[target].href}`, { transitionTypes: directionTypes(current, target) });
    }

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchend", onEnd);
    };
  }, [basePath, items, router]);

  return (
    <>
      {/* Reserva o espaço da cápsula no fim da página, para ela não cobrir o último conteúdo. */}
      <div aria-hidden="true" className="h-20 sm:hidden" />
      <nav
        aria-label="Menu principal"
        style={{ viewTransitionName: "bottom-nav" }}
        className={cn(
          "fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 transition-transform duration-300 ease-out motion-reduce:transition-none sm:hidden",
          hidden && "translate-y-[calc(100%+1.5rem+env(safe-area-inset-bottom))]"
        )}
      >
        <ul className="flex items-center gap-1 rounded-full border border-border bg-background/90 p-1.5 shadow-lg shadow-black/20 backdrop-blur">
          {items.map((item, index) => {
            const href = `${basePath}${item.href}`;
            const active = index === activeIndex;
            const Icon = ICONS[item.icon];
            return (
              <li key={href} className={cn("min-w-0", active ? "flex-none" : "flex-1")}>
                <Link
                  href={href}
                  // O nome das abas inativas fica recolhido (largura zero): o rótulo garante o nome para leitores de tela.
                  aria-label={item.label}
                  title={item.label}
                  aria-current={index === routeIndex ? "page" : undefined}
                  transitionTypes={routeIndex >= 0 && index !== routeIndex ? directionTypes(routeIndex, index) : undefined}
                  onClick={() => {
                    if (index !== routeIndex) setPending({ index, from: pathname });
                  }}
                  className={cn(
                    "flex h-11 items-center justify-center rounded-full px-3 transition-[background-color,color,padding] duration-300 ease-out motion-reduce:transition-none",
                    active ? "bg-primary px-4 text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span className="relative shrink-0">
                    <Icon className="size-5" strokeWidth={active ? 2.5 : 2} />
                    {item.badge && <span className="absolute -top-2 left-full -ml-1.5">{item.badge}</span>}
                  </span>
                  {/* O nome abre e fecha deslizando (largura animada); fica legível para leitores de tela. */}
                  <span
                    className={cn(
                      "grid transition-[grid-template-columns,opacity,margin] duration-300 ease-out motion-reduce:transition-none",
                      active ? "ml-1.5 grid-cols-[1fr] opacity-100" : "ml-0 grid-cols-[0fr] opacity-0"
                    )}
                  >
                    <span className="overflow-hidden whitespace-nowrap text-sm font-semibold">{item.label}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
