"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getLiveSessionUserId } from "@/lib/auth/session";
import { ownModulesError, type OwnModules } from "@/lib/modules";
import { createOwnPlan } from "@/lib/team/solo";

// Primeiro acesso: grava a escolha de telas e marca que a pessoa já escolheu (a tela não volta).
export async function chooseModules(input: OwnModules) {
  return saveOwnModules(input, true);
}

// Configurações > Opções de uso: muda a escolha depois.
export async function updateOwnModules(input: OwnModules) {
  return saveOwnModules(input, false);
}

// Usa o service role: a pessoa não pode alterar `profiles.modules_chosen` nem criar a própria linha em
// `students` pelo navegador. Desligar uma tela só a esconde; protocolos e históricos não são apagados.
async function saveOwnModules(input: OwnModules, firstAccess: boolean) {
  const userId = await getLiveSessionUserId();
  if (!userId) return { error: "Sua sessão expirou. Entre novamente." };

  const admin = createAdminClient();
  const { data: profile } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
  if (!profile) return { error: "Conta não encontrada." };

  const modules = { workout: input?.workout, diet: input?.diet };
  const invalid = ownModulesError(profile.role, modules);
  if (invalid) return { error: invalid };

  const { data: existing, error: findError } = await admin
    .from("students")
    .select("id")
    .eq("trainer_id", userId)
    .eq("profile_id", userId)
    .maybeSingle();
  if (findError) return { error: "Não foi possível salvar a sua escolha. Tente novamente." };

  if (existing) {
    const { error } = await admin
      .from("students")
      .update({ has_workout: modules.workout, has_diet: modules.diet })
      .eq("id", existing.id);
    if (error) return { error: "Não foi possível salvar a sua escolha. Tente novamente." };
  } else if (modules.workout || modules.diet) {
    // Profissional que escolheu "nenhuma" não ganha linha; quem liga alguma tela ganha agora.
    const created = await createOwnPlan(userId, modules);
    if (!created) return { error: "Não foi possível salvar a sua escolha. Tente novamente." };
  }

  if (firstAccess) {
    const { error } = await admin.from("profiles").update({ modules_chosen: true }).eq("id", userId);
    if (error) return { error: "Não foi possível salvar a sua escolha. Tente novamente." };
  }

  // Menus e telas de todas as áreas dependem da escolha.
  revalidatePath("/", "layout");
  return { success: true };
}
