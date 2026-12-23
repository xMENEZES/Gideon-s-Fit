"use server";

import { createClient } from "@/lib/supabase/server";
import { getSessionUserId } from "@/lib/auth/session";
import { addDays, isIsoDate, todayBR } from "@/lib/dates";
import { quotaMessage } from "@/lib/quota";
import { revalidateModule } from "@/lib/actions/revalidate";
import { listExerciseCatalog } from "@/lib/actions/exercise-catalog";
import { readSheetRows } from "@/lib/import/read-sheet";
import {
  buildWorkoutPayload,
  parseWorkoutRows,
  withCatalogSuggestions,
  type DraftDay,
  type ImportNotice,
} from "@/lib/import/workout-import";

// Duração máxima de um protocolo importado (o "Novo protocolo" oferece até 3 meses; aqui há folga).
const MAX_PROTOCOL_DAYS = 366;

// Quem monta este plano: o profissional do aluno ou, no plano próprio, a própria pessoa. O banco
// confere de novo na gravação (import_workout_protocol); aqui é só para não ler arquivo à toa.
async function canEditPlan(studentId: string): Promise<boolean> {
  const userId = await getSessionUserId();
  if (!userId || typeof studentId !== "string") return false;
  const supabase = await createClient();
  const { data } = await supabase
    .from("students")
    .select("id")
    .eq("id", studentId)
    .eq("trainer_id", userId)
    .maybeSingle();
  return !!data;
}

// Lê a planilha e devolve o rascunho para a revisão. Não grava nada; o arquivo não é guardado.
export async function previewWorkoutImport(
  studentId: string,
  formData: FormData
): Promise<{ error: string } | { success: true; days: DraftDay[]; notices: ImportNotice[] }> {
  if (!(await canEditPlan(studentId))) return { error: "Você não tem permissão para editar o treino deste plano." };

  const file = formData.get("file");
  if (!(file instanceof File)) return { error: "Escolha a planilha do treino." };

  const read = readSheetRows(new Uint8Array(await file.arrayBuffer()), file.name, "Treino");
  if (!read.ok) return { error: read.error };

  const parsed = parseWorkoutRows(read.rows);
  if (!parsed.ok) return { error: parsed.error };

  const catalog = await listExerciseCatalog();
  return { success: true, days: withCatalogSuggestions(parsed.days, catalog), notices: parsed.notices };
}

// Grava o treino revisado como o protocolo ativo (o atual vai para o histórico). O que vem da tela
// de revisão é conferido de novo aqui (buildWorkoutPayload) e no banco.
export async function saveWorkoutImport(studentId: string, input: { endDate: string; days: unknown }) {
  if (!(await canEditPlan(studentId))) return { error: "Você não tem permissão para editar o treino deste plano." };

  const today = todayBR();
  const endDate = typeof input?.endDate === "string" ? input.endDate : "";
  if (!isIsoDate(endDate) || endDate < today || endDate > addDays(today, MAX_PROTOCOL_DAYS)) {
    return { error: "Escolha uma data de término válida (de hoje até 1 ano)." };
  }

  const built = buildWorkoutPayload(input?.days);
  if ("error" in built) return { error: built.error };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("import_workout_protocol", {
    p_student_id: studentId,
    // O banco usa UTC: sem isto, o protocolo criado à noite começaria "amanhã".
    p_start_date: today,
    p_end_date: endDate,
    p_days: built.days,
  });

  if (error || !data) {
    if (error?.message?.includes("import_forbidden")) return { error: "Você não tem permissão para editar o treino deste plano." };
    return { error: quotaMessage(error) ?? "Não foi possível salvar o treino importado. Tente novamente." };
  }

  revalidateModule(studentId, "treino");
  return { success: true as const };
}
