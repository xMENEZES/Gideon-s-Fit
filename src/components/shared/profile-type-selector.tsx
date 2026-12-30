"use client";

import { Dumbbell, User } from "lucide-react";
import { cn } from "@/lib/utils";

export type ProfileType = "trainer" | "standard";

const OPTIONS: {
  value: ProfileType;
  title: string;
  description: string;
  // Observação curta abaixo da descrição (ex.: o que o app não faz por segurança).
  note?: string;
  icon: typeof User;
}[] = [
  {
    value: "trainer",
    title: "Uso profissional",
    description:
      "Para personal trainers e nutricionistas. Monte protocolos de treino, de alimentação ou dos dois e acompanhe os alunos do seu time.",
    icon: Dumbbell,
  },
  {
    value: "standard",
    title: "Uso pessoal",
    description:
      "Para quem treina por conta própria. Monte seus protocolos de treino, de alimentação ou dos dois, gere um treino com o Gideon's ou entre no time de um profissional.",
    note: "Por segurança, o Gideon's não gera dietas. Se você já tem uma (de um nutricionista, por exemplo), pode cadastrá-la.",
    icon: User,
  },
];

export function ProfileTypeSelector({
  value,
  onChange,
}: {
  value: ProfileType | undefined;
  onChange: (value: ProfileType) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Tipo de perfil" className="grid gap-3">
      {OPTIONS.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors",
              selected
                ? "border-primary-ink bg-accent"
                : "border-border hover:border-primary-ink/60"
            )}
          >
            <option.icon className="mt-0.5 size-5 shrink-0 text-primary-ink" />
            <span className="flex flex-col gap-0.5">
              <span className="text-sm font-medium">{option.title}</span>
              <span className="text-xs text-muted-foreground">{option.description}</span>
              {option.note && <span className="text-xs italic text-muted-foreground">{option.note}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
