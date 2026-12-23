import type { UserRole } from "@/lib/types/database.types";

// Telas que a pessoa usa para SI MESMA (plano próprio): Treino e/ou Dieta.
// - Usuário Padrão: escolhe no primeiro acesso e muda em Configurações > Opções de uso; precisa de pelo menos uma.
// - Profissional: pode também usar o app para o próprio treino/dieta; aqui "nenhuma" vale (ele só acompanha
//   os alunos). A escolha dele não muda nada para os alunos.
// - Aluno de time: quem define é o profissional (na aprovação e na configuração do aluno).
// A escolha fica na linha do plano próprio (students com trainer_id = profile_id), em has_workout/has_diet.
export type OwnModules = { workout: boolean; diet: boolean };

export const MODULES_PATH = "/escolher-telas";

export function canHaveOwnPlan(role: UserRole | null | undefined): role is "standard" | "trainer" {
  return role === "standard" || role === "trainer";
}

// Mensagem de erro da escolha (ou null se estiver tudo certo).
export function ownModulesError(role: UserRole | null | undefined, modules: OwnModules): string | null {
  if (!canHaveOwnPlan(role)) {
    return role === "student"
      ? "Enquanto você estiver em um time, quem define as suas telas é o seu profissional."
      : "Este perfil não tem plano próprio.";
  }
  if (typeof modules?.workout !== "boolean" || typeof modules?.diet !== "boolean") return "Escolha inválida.";
  if (role === "standard" && !modules.workout && !modules.diet) {
    return "Escolha pelo menos Treino ou Dieta.";
  }
  return null;
}

export function hasAnyModule(modules: OwnModules | null | undefined): boolean {
  return Boolean(modules && (modules.workout || modules.diet));
}

// Primeira tela do plano próprio: o treino; quem só usa a dieta abre direto nela.
export function ownPlanHome(modules: OwnModules): "/meu-plano/treino" | "/meu-plano/dieta" {
  return !modules.workout && modules.diet ? "/meu-plano/dieta" : "/meu-plano/treino";
}

// Quem ainda precisa ver a tela "O que você quer usar?": perfil já escolhido, escolha de telas pendente.
export function needsModuleChoice(
  profile: { role: UserRole; onboarded: boolean; modules_chosen?: boolean | null } | null | undefined
): boolean {
  return Boolean(profile && profile.onboarded && profile.modules_chosen === false && canHaveOwnPlan(profile.role));
}
