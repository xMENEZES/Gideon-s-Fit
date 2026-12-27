"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AchievementsSkeleton } from "@/components/shared/achievements-skeleton";
import { ACHIEVEMENTS_COOKIE } from "@/lib/achievements-pref";
import { cn } from "@/lib/utils";

// Cartão "Conquistas" do Status, que pode ser minimizado. A escolha fica guardada neste aparelho
// (cookie lido pelo servidor, então a tela já abre minimizada, sem piscar). Minimizado, o servidor
// nem busca os dados; ao abrir de novo, a tela é atualizada e o conteúdo chega no espaço reservado.
export function AchievementsCard({ initialOpen, children }: { initialOpen: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(initialOpen);
  const [, startTransition] = useTransition();

  function toggle() {
    const next = !open;
    setOpen(next);
    // Um ano; vale para todo o app neste navegador (ou no app instalado).
    document.cookie = `${ACHIEVEMENTS_COOKIE}=${next ? "aberto" : "fechado"}; path=/; max-age=31536000; samesite=lax`;
    // Estava minimizado: o servidor não tinha buscado os dados. Atualiza para trazê-los.
    if (next && !children) startTransition(() => router.refresh());
  }

  return (
    <Card className={cn(!open && "gap-0 py-3")}>
      <CardHeader className={cn(!open && "py-0")}>
        <CardTitle>
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-controls="conquistas-conteudo"
            className="-my-1 flex w-full items-center justify-between gap-2 rounded-md py-1 text-left focus-visible:outline-2 focus-visible:outline-primary-ink"
          >
            Conquistas
            <span className="sr-only">{open ? "(minimizar)" : "(abrir)"}</span>
            <ChevronDown
              aria-hidden="true"
              className={cn(
                "size-5 text-muted-foreground transition-transform duration-200 motion-reduce:transition-none",
                open && "rotate-180"
              )}
            />
          </button>
        </CardTitle>
      </CardHeader>
      {open && (
        <CardContent id="conquistas-conteudo">{children ?? <AchievementsSkeleton />}</CardContent>
      )}
    </Card>
  );
}
