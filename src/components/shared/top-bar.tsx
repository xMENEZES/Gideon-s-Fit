import Link from "next/link";
import { LogOut, Settings } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { signOut } from "@/lib/actions/auth";

// Com menu de navegação (profissional) a barra tem vários links, então só vira uma
// linha única em telas largas (lg); abaixo disso o menu desce para a 2ª linha e o
// tema e o "Sair" ficam sempre ao lado do logo. Sem menu (aluno, Usuário Padrão e
// admin) a linha única já cabe a partir de sm.
const LAYOUT = {
  withNav: {
    outer: "flex flex-col gap-3 px-3 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:py-4",
    firstRow: "flex items-center justify-between lg:contents",
    compactControls: "flex items-center gap-1 lg:hidden",
    // No celular (< sm) o menu vai para a barra de baixo (BottomNav); aqui só aparece a partir de sm.
    nav: "flex flex-wrap items-center justify-center gap-x-2 gap-y-2 max-sm:hidden sm:gap-x-4 lg:flex-nowrap lg:justify-end [&_a]:whitespace-nowrap",
    toggle: "hidden lg:block",
    name: "hidden text-sm text-muted-foreground xl:inline",
    signOut: "hidden lg:block",
  },
  withoutNav: {
    outer: "flex flex-col gap-3 px-3 py-3 sm:flex-row sm:px-6 sm:items-center sm:justify-between sm:py-4",
    firstRow: "flex items-center justify-between sm:contents",
    compactControls: "flex items-center gap-1 sm:hidden",
    nav: "hidden items-center justify-end gap-3 sm:flex lg:gap-4",
    toggle: "hidden sm:block",
    name: "hidden text-sm text-muted-foreground lg:inline",
    signOut: "hidden sm:block",
  },
} as const;

function AccountLink() {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      nativeButton={false}
      render={<Link href="/conta" />}
      title="Configurações"
    >
      <Settings />
      <span className="sr-only">Configurações</span>
    </Button>
  );
}

export function TopBar({
  fullName,
  homeHref,
  children,
}: {
  fullName: string;
  homeHref: string;
  children?: React.ReactNode;
}) {
  const layout = children ? LAYOUT.withNav : LAYOUT.withoutNav;

  return (
    // @container: com fonte grande (ou tela muito estreita) o nome some e fica só o logo, em vez de
    // quebrar em duas linhas. O nome continua para leitor de tela.
    <header className="@container border-b border-border">
      <div className={layout.outer}>
        <div className={layout.firstRow}>
          <Link href={homeHref} className="flex items-center gap-2 text-brand">
            <BrandMark className="h-7 w-auto" />
            <span className="text-lg font-bold tracking-tight whitespace-nowrap text-foreground @max-[19rem]:sr-only">
              Gideon&apos;s Fit
            </span>
          </Link>
          <div className={layout.compactControls}>
            <ThemeToggle />
            <AccountLink />
            <form action={signOut}>
              <Button variant="ghost" size="sm" type="submit">
                <LogOut className="size-4" />
                Sair
              </Button>
            </form>
          </div>
        </div>
        <div className={layout.nav}>
          {children}
          <div className={layout.toggle}>
            <ThemeToggle />
          </div>
          <div className={layout.toggle}>
            <AccountLink />
          </div>
          <span className={layout.name}>{fullName}</span>
          <form action={signOut} className={layout.signOut}>
            <Button variant="ghost" size="sm" type="submit">
              <LogOut className="size-4" />
              Sair
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
