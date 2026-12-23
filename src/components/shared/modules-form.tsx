"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Dumbbell, Info, Utensils } from "lucide-react";
import { toast } from "sonner";
import { chooseModules, updateOwnModules } from "@/lib/actions/modules";
import { ownModulesError, type OwnModules } from "@/lib/modules";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Role = "standard" | "trainer";

const OPTIONS: { key: keyof OwnModules; title: string; description: Record<Role, string>; icon: typeof Dumbbell }[] = [
  {
    key: "workout",
    title: "Treino",
    description: {
      standard: "Monte e acompanhe o seu protocolo de treino.",
      trainer: "Monte seu próprio treino e registre suas séries.",
    },
    icon: Dumbbell,
  },
  {
    key: "diet",
    title: "Dieta",
    description: {
      standard: "Monte e acompanhe o seu protocolo alimentar.",
      trainer: "Monte sua própria dieta e marque suas refeições.",
    },
    icon: Utensils,
  },
];

// Escolha de telas do plano próprio: no primeiro acesso ("first-access") e em Configurações > Opções de uso.
export function ModulesForm({
  role,
  initial,
  mode,
}: {
  role: Role;
  initial: OwnModules;
  mode: "first-access" | "settings";
}) {
  const router = useRouter();
  const [modules, setModules] = useState<OwnModules>(initial);
  const [pending, setPending] = useState(false);
  const invalid = ownModulesError(role, modules);
  const unchanged = mode === "settings" && modules.workout === initial.workout && modules.diet === initial.diet;

  async function handleSave() {
    if (invalid) {
      toast.error(invalid);
      return;
    }
    setPending(true);
    const result = await (mode === "first-access" ? chooseModules(modules) : updateOwnModules(modules));
    if (result?.error) {
      toast.error(result.error);
      setPending(false);
      return;
    }
    if (mode === "first-access") {
      window.location.href = "/";
      return;
    }
    toast.success("Opções de uso salvas.");
    setPending(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Telas que você quer usar" className="grid gap-3">
        {OPTIONS.map((option) => {
          const selected = modules[option.key];
          return (
            <button
              key={option.key}
              type="button"
              role="checkbox"
              aria-checked={selected}
              onClick={() => setModules((current) => ({ ...current, [option.key]: !current[option.key] }))}
              className={cn(
                "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                selected ? "border-primary-ink bg-accent" : "border-border hover:border-primary-ink/60"
              )}
            >
              <option.icon className="mt-0.5 size-5 shrink-0 text-primary-ink" />
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-sm font-medium">{option.title}</span>
                <span className="text-xs text-muted-foreground">{option.description[role]}</span>
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border",
                  selected ? "border-primary-ink bg-primary-ink text-background" : "border-border"
                )}
              >
                {selected && <Check className="size-3.5" strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>

      {role === "trainer" ? (
        <p className="text-xs text-muted-foreground">
          Esta escolha vale apenas para a sua conta; seus alunos mantêm as telas definidas para cada um. Deixe
          as duas opções desmarcadas se quiser apenas acompanhar seus alunos.
        </p>
      ) : (
        invalid && <p className="text-xs text-destructive">{invalid}</p>
      )}

      {mode === "first-access" && (
        <p className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-primary-ink" />
          <span>
            Você pode mudar isso depois em <strong className="text-foreground">Configurações &gt; Opções de uso</strong>.
          </span>
        </p>
      )}

      <Button onClick={handleSave} disabled={pending || Boolean(invalid) || unchanged} className="w-full">
        {pending ? "Salvando..." : mode === "first-access" ? "Continuar" : "Salvar"}
      </Button>
    </div>
  );
}
