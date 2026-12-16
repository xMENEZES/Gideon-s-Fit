import Link from "next/link";
import { BrandMark } from "@/components/shared/brand-mark";
import { cn } from "@/lib/utils";

// Moldura das telas de entrada (login e cadastro): a marca grande, com o "G" em cima do nome, na metade
// de cima da tela, e o bloco de ações começando por volta do meio. Quando um formulário abre
// (`compact`), a marca encolhe para dar espaço. Logo abaixo do bloco ficam os links dos documentos.
export function EntradaShell({
  subtitle,
  compact = false,
  brandArea = "half",
  children,
}: {
  subtitle: string;
  compact?: boolean;
  // Altura da área da marca: metade da tela (login) ou um terço (cadastro, que tem mais conteúdo).
  brandArea?: "half" | "third";
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background px-4">
      <div
        className={cn(
          "flex shrink-0 flex-col items-center justify-end gap-3 pb-8 pt-12 text-center",
          compact ? "min-h-0" : brandArea === "third" ? "min-h-[33dvh]" : "min-h-[50dvh]"
        )}
      >
        <BrandMark className="h-16 w-auto text-brand sm:h-20" />
        <span className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">Gideon&apos;s Fit</span>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>

      <div className="flex flex-1 flex-col items-center pb-10">
        <div className="flex w-full max-w-sm flex-col gap-3">
          {children}
          <nav aria-label="Documentos" className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Link href="/privacidade" className="hover:text-foreground hover:underline">
              Política de Privacidade
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/termos" className="hover:text-foreground hover:underline">
              Termos de Uso
            </Link>
          </nav>
        </div>
      </div>
    </div>
  );
}
