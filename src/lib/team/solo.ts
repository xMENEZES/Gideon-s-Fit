import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProfile, getSessionUserId } from "@/lib/auth/session";
import type { OwnModules } from "@/lib/modules";

// O plano próprio é uma linha em `students` em que a pessoa é, ao mesmo tempo, o "profissional" e o
// "aluno" (trainer_id = profile_id). Assim as regras de acesso e as telas de edição existentes funcionam
// sem mudanças. Vale para o Usuário Padrão e, desde a escolha de telas, também para o profissional que
// quer usar o app para o próprio treino/dieta. Essa linha nunca é um aluno do time: as listas de alunos,
// a cota e o ranking a ignoram (profile_id <> trainer_id).
//
// - Usuário Padrão: a linha é criada na primeira visita à área "Meu plano" (ou na escolha de telas), com
//   as duas telas ligadas.
// - Profissional: a linha só nasce quando ele liga Treino ou Dieta (escolha de telas ou Configurações).
export type OwnPlan = { id: string } & OwnModules;

export const getOwnPlan = cache(async (): Promise<OwnPlan | null> => {
  const userId = await getSessionUserId();
  if (!userId) return null;

  const supabase = await createClient();
  const find = () =>
    supabase
      .from("students")
      .select("id, has_workout, has_diet")
      .eq("trainer_id", userId)
      .eq("profile_id", userId)
      .maybeSingle();

  const { data: existing } = await find();
  if (existing) return toPlan(existing);

  const profile = await getProfile();
  if (profile?.role !== "standard") return null;

  const created = await createOwnPlan(userId, { workout: true, diet: true });
  if (created) return created;

  // Outra requisição pode ter criado a linha no mesmo instante.
  const { data: raced } = await find();
  return raced ? toPlan(raced) : null;
});

export const getSoloStudentId = cache(async (): Promise<string | null> => (await getOwnPlan())?.id ?? null);

// Cria a linha do plano próprio (service role: a pessoa não tem permissão de inserir em `students`).
// Devolve null se não conseguiu (por exemplo, outra requisição criou a linha antes).
export async function createOwnPlan(userId: string, modules: OwnModules): Promise<OwnPlan | null> {
  const admin = createAdminClient();
  const { data: owner } = await admin.from("profiles").select("email").eq("id", userId).single();
  if (!owner) return null;

  const { data } = await admin
    .from("students")
    .insert({
      trainer_id: userId,
      profile_id: userId,
      email: owner.email,
      has_workout: modules.workout,
      has_diet: modules.diet,
    })
    .select("id, has_workout, has_diet")
    .single();
  return data ? toPlan(data) : null;
}

function toPlan(row: { id: string; has_workout: boolean; has_diet: boolean }): OwnPlan {
  return { id: row.id, workout: row.has_workout, diet: row.has_diet };
}
