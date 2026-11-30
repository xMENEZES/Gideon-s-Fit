import { describe, expect, it } from "vitest";
import { canHaveOwnPlan, hasAnyModule, needsModuleChoice, ownModulesError, ownPlanHome } from "./modules";

const BOTH = { workout: true, diet: true };
const NONE = { workout: false, diet: false };
const ONLY_WORKOUT = { workout: true, diet: false };
const ONLY_DIET = { workout: false, diet: true };

describe("quem tem plano próprio", () => {
  it("Usuário Padrão e profissional têm; aluno de time e administrador não", () => {
    expect(canHaveOwnPlan("standard")).toBe(true);
    expect(canHaveOwnPlan("trainer")).toBe(true);
    expect(canHaveOwnPlan("student")).toBe(false);
    expect(canHaveOwnPlan("admin")).toBe(false);
    expect(canHaveOwnPlan(null)).toBe(false);
  });
});

describe("validação da escolha de telas", () => {
  it("Usuário Padrão precisa de pelo menos uma tela", () => {
    expect(ownModulesError("standard", NONE)).toBe("Escolha pelo menos Treino ou Dieta.");
    expect(ownModulesError("standard", ONLY_WORKOUT)).toBeNull();
    expect(ownModulesError("standard", ONLY_DIET)).toBeNull();
    expect(ownModulesError("standard", BOTH)).toBeNull();
  });

  it("profissional pode não usar nenhuma (só acompanha os alunos)", () => {
    expect(ownModulesError("trainer", NONE)).toBeNull();
    expect(ownModulesError("trainer", BOTH)).toBeNull();
  });

  it("aluno de time não escolhe: quem define é o profissional", () => {
    expect(ownModulesError("student", BOTH)).toMatch(/profissional/);
  });

  it("administrador não tem plano próprio", () => {
    expect(ownModulesError("admin", BOTH)).toBe("Este perfil não tem plano próprio.");
  });

  it("recusa valores que não são sim/não", () => {
    expect(ownModulesError("standard", { workout: "sim", diet: true } as never)).toBe("Escolha inválida.");
    expect(ownModulesError("trainer", null as never)).toBe("Escolha inválida.");
  });
});

describe("primeira tela do plano próprio", () => {
  it("abre no treino, e direto na dieta para quem só usa a dieta", () => {
    expect(ownPlanHome(BOTH)).toBe("/meu-plano/treino");
    expect(ownPlanHome(ONLY_WORKOUT)).toBe("/meu-plano/treino");
    expect(ownPlanHome(ONLY_DIET)).toBe("/meu-plano/dieta");
  });

  it("hasAnyModule só é verdadeiro com pelo menos uma tela", () => {
    expect(hasAnyModule(NONE)).toBe(false);
    expect(hasAnyModule(null)).toBe(false);
    expect(hasAnyModule(ONLY_DIET)).toBe(true);
  });
});

describe("quem vê a tela de escolha no primeiro acesso", () => {
  it("só contas com perfil escolhido e escolha de telas pendente", () => {
    expect(needsModuleChoice({ role: "standard", onboarded: true, modules_chosen: false })).toBe(true);
    expect(needsModuleChoice({ role: "trainer", onboarded: true, modules_chosen: false })).toBe(true);
    expect(needsModuleChoice({ role: "standard", onboarded: true, modules_chosen: true })).toBe(false);
    // Perfil ainda não escolhido (login com Google): primeiro escolhe o perfil.
    expect(needsModuleChoice({ role: "standard", onboarded: false, modules_chosen: false })).toBe(false);
    expect(needsModuleChoice({ role: "student", onboarded: true, modules_chosen: false })).toBe(false);
    expect(needsModuleChoice({ role: "admin", onboarded: true, modules_chosen: false })).toBe(false);
    expect(needsModuleChoice(null)).toBe(false);
  });

  it("sem a coluna (banco ainda sem a 0039) não trava ninguém", () => {
    expect(needsModuleChoice({ role: "standard", onboarded: true })).toBe(false);
    expect(needsModuleChoice({ role: "standard", onboarded: true, modules_chosen: null })).toBe(false);
  });
});
