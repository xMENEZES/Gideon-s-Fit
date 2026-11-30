import type { ProtocolType } from "@/lib/types/database.types";

export type StudentOptionRow = {
  id: string;
  nickname: string | null;
  profile_id: string;
  has_workout: boolean;
  has_diet: boolean;
  profiles: { full_name: string } | null;
};

export const OWN_PLAN_LABEL = "Meu plano (você)";

// Opções de "Aplicar modelo": os alunos do time e, primeiro, o plano próprio do profissional — só quando
// ele usa aquela tela (Treino para modelo de treino, Dieta para modelo alimentar).
export function toStudentOptions(rows: StudentOptionRow[], ownerId: string, type: ProtocolType) {
  const own = rows.find((row) => row.profile_id === ownerId);
  const ownOn = own && (type === "workout" ? own.has_workout : own.has_diet);
  const team = rows
    .filter((row) => row.profile_id !== ownerId)
    .map((row) => ({ id: row.id, name: row.nickname ?? row.profiles?.full_name ?? "Aluno" }));
  return ownOn ? [{ id: own.id, name: OWN_PLAN_LABEL }, ...team] : team;
}
