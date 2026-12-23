import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getProfile, getSessionUserId } from "@/lib/auth/session";
import { roleHome } from "@/lib/auth/roles";
import { SectionTabs } from "@/components/shared/section-tabs";

const ROLE_LABEL: Record<string, string> = {
  admin: "Administrador",
  trainer: "Uso profissional",
  student: "Aluno de um time",
  standard: "Uso pessoal",
};

// Configurações (ícone de engrenagem; antes "Perfil" e "Minha conta"): "Informações do perfil" (data
// de nascimento, altura e peso), "Opções de uso" (telas de Treino e/ou Dieta) e "Conta e segurança" (antes
// "Conta e segurança": aviso de descanso, chaves de acesso, aparelhos conectados e exclusão). O administrador não
// treina, então só tem "Conta e segurança". Os endereços continuam /conta/dados, /conta/configuracoes e
// /conta/informacoes.
export default async function ProfileLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  const userId = await getSessionUserId();
  const supabase = await createClient();
  const { data: account } = await supabase
    .from("profiles")
    .select("email")
    .eq("id", userId!)
    .maybeSingle();

  const role = profile?.role ?? "standard";
  const email = account?.email ?? "";

  const tabs = [
    role !== "admin" && { href: "/dados", label: "Informações do perfil", shortLabel: "Perfil" },
    role !== "admin" && { href: "/configuracoes", label: "Opções de uso" },
    { href: "/informacoes", label: "Conta e segurança", shortLabel: "Conta" },
  ].filter((tab): tab is { href: string; label: string; shortLabel?: string } => Boolean(tab));

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={roleHome(profile?.role)}
        className="flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Voltar
      </Link>

      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="text-sm text-muted-foreground">
          {profile?.full_name} · {email}
        </p>
        {/* O tipo de uso fica numa linha própria: sem separador sobrando no fim da linha de cima. */}
        <p className="text-sm text-muted-foreground">{ROLE_LABEL[role]}</p>
      </div>

      <SectionTabs basePath="/conta" items={tabs} />

      {children}
    </div>
  );
}
