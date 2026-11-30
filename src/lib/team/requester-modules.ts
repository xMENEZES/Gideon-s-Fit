import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { OwnModules } from "@/lib/modules";

// Telas que cada pessoa usa no plano próprio dela: viram a sugestão do profissional na aprovação do time.
// O plano próprio não é apagado ao entrar no time, então ao sair ela volta a ter a mesma escolha.
// Sem plano próprio (ou sem nenhuma tela ligada), a sugestão é Treino e Dieta.
// Fora de um arquivo "use server" de propósito: não pode virar uma ação chamável pelo navegador.
export async function requesterModules(userIds: string[]): Promise<Map<string, OwnModules>> {
  const result = new Map<string, OwnModules>(userIds.map((id) => [id, { workout: true, diet: true }]));
  if (!userIds.length) return result;

  const admin = createAdminClient();
  const { data } = await admin
    .from("students")
    .select("profile_id, trainer_id, has_workout, has_diet")
    .in("profile_id", userIds)
    .in("trainer_id", userIds);
  for (const row of data ?? []) {
    if (row.trainer_id !== row.profile_id) continue;
    if (row.has_workout || row.has_diet) result.set(row.profile_id, { workout: row.has_workout, diet: row.has_diet });
  }
  return result;
}
