import Link from "next/link";
import { Check, User, Users, type LucideIcon } from "lucide-react";
import { BrandMark } from "@/components/shared/brand-mark";
import { AccountDeletedNotice } from "@/components/shared/account-deleted-notice";
import { Button } from "@/components/ui/button";

// Página de divulgação (quem abre o app sem login). Mostra em dois cartões o que cada uso oferece,
// sem textos longos: "Uso Pessoal" (quem treina e/ou faz dieta por conta própria) e "Uso
// Profissional" (personal trainer ou nutricionista com alunos). Só cita o que o app já tem.
const USES: { icon: LucideIcon; title: string; items: string[] }[] = [
  {
    icon: User,
    title: "Uso pessoal",
    items: ["Gere ou monte seu treino", "Registre cargas e veja sua evolução", "Acompanhe dieta, status e conquistas"],
  },
  {
    icon: Users,
    title: "Uso profissional",
    items: ["Monte treino e dieta para cada aluno", "Acompanhe cargas e refeições", "Crie um ranking para o time"],
  },
];

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background px-6 py-5 sm:py-8 short:py-3">
      <AccountDeletedNotice />
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-8 md:max-w-3xl short:gap-4">
        <header className="flex items-center gap-2.5">
          <BrandMark className="h-7 w-auto text-brand sm:h-8" />
          <span className="text-xl font-bold tracking-tight sm:text-2xl">Gideon&apos;s Fit</span>
        </header>

        <main className="flex flex-1 flex-col justify-center gap-6 short:gap-3">
          {/* Duas linhas fixas; abaixo de 360 px a fonte diminui para a 1ª linha não quebrar. */}
          <h1 className="text-center text-2xl font-bold leading-tight tracking-tight max-[359px]:text-xl sm:text-4xl md:text-5xl">
            <span className="block">Seu treino e sua dieta</span>
            <span className="block text-primary-ink">em um só app</span>
          </h1>

          <ul className="grid gap-3 md:grid-cols-2 md:gap-4" aria-label="O que o Gideon's oferece">
            {USES.map((use) => (
              <li key={use.title} className="rounded-xl border border-border bg-card p-4 short:p-3">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary-ink">
                    <use.icon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h2 className="text-base font-semibold">{use.title}</h2>
                </div>
                <ul className="mt-3 flex flex-col gap-1.5 text-sm text-muted-foreground short:mt-2 short:gap-1">
                  {use.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary-ink" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </main>

        <footer className="mx-auto flex w-full max-w-sm flex-col items-center gap-3">
          <Button size="lg" className="h-12 w-full text-base" nativeButton={false} render={<Link href="/cadastro" />}>
            Criar conta
          </Button>
          <p className="text-sm text-muted-foreground">
            Já tem conta?{" "}
            <Link href="/login" className="font-medium text-primary-ink underline-offset-4 hover:underline">
              Entrar
            </Link>
          </p>
        </footer>
      </div>
    </div>
  );
}
