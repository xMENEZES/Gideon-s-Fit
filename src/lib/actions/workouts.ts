"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidateModule } from "@/lib/actions/revalidate";
import { quotaMessage } from "@/lib/quota";
import { todayBR } from "@/lib/dates";
import { parseLoadValue } from "@/lib/load-values";
import { canChangeLog } from "@/lib/load-log-edit";
import { awardSeals } from "@/lib/gamification/award";
import { exerciseFields } from "@/lib/exercise-row";
import {
  workoutDaySchema,
  exerciseSchema,
  loadLogSchema,
  cardioLogSchema,
  type WorkoutDayInput,
  type ExerciseInput,
  type LoadLogInput,
  type CardioLogInput,
} from "@/lib/validations/workout.schema";

type Client = Awaited<ReturnType<typeof createClient>>;

// Tipo do exercício (as regras de acesso já limitam à pessoa dona do plano).
async function exerciseKind(supabase: Client, exerciseId: string) {
  const { data } = await supabase.from("exercises").select("kind").eq("id", exerciseId).maybeSingle();
  return data?.kind ?? null;
}

export async function createWorkoutDay(
  studentId: string,
  protocolId: string,
  input: WorkoutDayInput
) {
  const parsed = workoutDaySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  const { error } = await supabase.from("workout_days").insert({
    protocol_id: protocolId,
    name: parsed.data.name,
  });

  if (error) return { error: quotaMessage(error) ?? "Não foi possível criar o dia de treino." };

  revalidateModule(studentId, "treino");
  return { success: true };
}

export async function deleteWorkoutDay(studentId: string, workoutDayId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("workout_days").delete().eq("id", workoutDayId);
  if (error) return { error: "Não foi possível excluir o dia de treino." };

  revalidateModule(studentId, "treino");
  return { success: true };
}

export async function createExercise(
  studentId: string,
  workoutDayId: string,
  input: ExerciseInput
) {
  const parsed = exerciseSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  const { error } = await supabase.from("exercises").insert({
    workout_day_id: workoutDayId,
    kind: parsed.data.kind,
    ...exerciseFields(parsed.data),
  });

  if (error) return { error: quotaMessage(error) ?? "Não foi possível adicionar o exercício." };

  revalidateModule(studentId, "treino");
  return { success: true };
}

export async function deleteExercise(studentId: string, exerciseId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("exercises").delete().eq("id", exerciseId);
  if (error) return { error: "Não foi possível excluir o exercício." };

  revalidateModule(studentId, "treino");
  return { success: true };
}

export async function updateWorkoutDay(
  studentId: string,
  workoutDayId: string,
  input: WorkoutDayInput
) {
  const parsed = workoutDaySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workout_days")
    .update({ name: parsed.data.name })
    .eq("id", workoutDayId)
    .select("id");

  if (error || !data?.length) return { error: "Não foi possível atualizar o dia de treino." };

  revalidateModule(studentId, "treino");
  return { success: true };
}

export async function updateExercise(
  studentId: string,
  exerciseId: string,
  input: ExerciseInput
) {
  const parsed = exerciseSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("exercises")
    .update(exerciseFields(parsed.data))
    .eq("id", exerciseId)
    // O tipo não muda: só edita se o exercício for do mesmo tipo que o formulário enviou.
    .eq("kind", parsed.data.kind)
    .select("id");

  if (error || !data?.length) return { error: "Não foi possível atualizar o exercício." };

  revalidateModule(studentId, "treino");
  return { success: true };
}

// Chamada pelo próprio aluno, na tela dele — registra o que ele realmente
// levantou naquele treino, construindo o histórico de carga do exercício.
export async function createLoadLog(
  studentId: string,
  exerciseId: string,
  input: LoadLogInput
) {
  const parsed = loadLogSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sua sessão expirou. Entre novamente." };

  const { data: exercise } = await supabase
    .from("exercises")
    .select("kind, sets")
    .eq("id", exerciseId)
    .maybeSingle();
  if (!exercise) return { error: "Exercício não encontrado." };
  if (exercise.kind !== "strength") return { error: "Este é um exercício de cardio. Registre a sessão em vez da carga." };

  // Carga e repetições podem vir conjugadas ("10 + 15"): o primeiro valor vai para a coluna
  // numérica e o texto completo para weight_text / reps_text.
  const weight = parseLoadValue(parsed.data.weightKg, "weight");
  const reps = parsed.data.repsDone ? parseLoadValue(parsed.data.repsDone, "reps") : null;
  if (!weight) return { error: "Informe a carga em kg." };

  const { data: created, error } = await supabase.from("exercise_load_logs").insert({
    exercise_id: exerciseId,
    weight_kg: weight.first,
    weight_text: weight.text,
    reps_done: reps?.first ?? null,
    reps_text: reps?.text ?? null,
    // Séries em branco: vale o número de séries definido no exercício (o aluno fez as previstas).
    sets_done: parsed.data.setsDone ?? exercise.sets,
    equipment: parsed.data.equipment ?? null,
    // Sempre hoje, no dia de Brasília (o banco usa UTC e viraria o dia às 21h). A data não vem
    // do cliente: o histórico de treino não aceita datas passadas nem futuras.
    logged_at: todayBR(),
    notes: parsed.data.notes || null,
    created_by: user.id,
  }).select("id").single();

  if (error || !created) return { error: "Não foi possível registrar a carga." };

  await awardSeals(studentId);
  revalidateModule(studentId, "treino");
  // O id permite o "Desfazer" logo depois de registrar (apaga este registro).
  return { success: true, id: created.id };
}

const ONLY_LAST_WORKOUT = "Só é possível alterar os registros do último treino deste exercício.";

// O registro é do último treino daquele exercício (o dia mais recente com registro dele)? Só esses
// podem ser corrigidos ou apagados; o histórico mais antigo fica só para consulta (regra em
// src/lib/load-log-edit.ts, a mesma que a tela usa para mostrar o lápis e a lixeira).
async function isFromLastWorkout(supabase: Client, log: { exercise_id: string; logged_at: string }) {
  const { data: latest } = await supabase
    .from("exercise_load_logs")
    .select("logged_at")
    .eq("exercise_id", log.exercise_id)
    .order("logged_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return canChangeLog(log, latest ? [latest] : []);
}

// Corrige um registro de carga já feito: carga, repetições, séries e equipamento. A data não muda
// (o dia treinado, as sequências e os selos dependem dela). Só quem registrou consegue (regras de
// acesso da migração 0040); para os demais a alteração simplesmente não acontece.
export async function updateLoadLog(studentId: string, logId: string, input: LoadLogInput) {
  const parsed = loadLogSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sua sessão expirou. Entre novamente." };

  const { data: log } = await supabase
    .from("exercise_load_logs")
    .select("id, created_by, exercise_id, logged_at, exercises(kind, sets)")
    .eq("id", logId)
    .maybeSingle();
  if (!log || log.created_by !== user.id) return { error: "Registro não encontrado." };
  if (log.exercises?.kind !== "strength") return { error: "Este registro é de cardio." };
  if (!(await isFromLastWorkout(supabase, log))) return { error: ONLY_LAST_WORKOUT };

  const weight = parseLoadValue(parsed.data.weightKg, "weight");
  const reps = parsed.data.repsDone ? parseLoadValue(parsed.data.repsDone, "reps") : null;
  if (!weight) return { error: "Informe a carga em kg." };

  const { data: updated, error } = await supabase
    .from("exercise_load_logs")
    .update({
      weight_kg: weight.first,
      weight_text: weight.text,
      reps_done: reps?.first ?? null,
      reps_text: reps?.text ?? null,
      sets_done: parsed.data.setsDone ?? log.exercises?.sets ?? null,
      equipment: parsed.data.equipment ?? null,
    })
    .eq("id", logId)
    .select("id");
  if (error || !updated?.length) return { error: "Não foi possível alterar o registro." };

  revalidateModule(studentId, "treino");
  return { success: true };
}

// Apaga um registro de carga ou de cardio. O resultado do dia é recalculado pelo banco; os selos já
// conquistados ficam. Só quem registrou consegue (regras de acesso da migração 0040), e só os
// registros do último treino daquele exercício.
export async function deleteLoadLog(studentId: string, logId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sua sessão expirou. Entre novamente." };

  const { data: log } = await supabase
    .from("exercise_load_logs")
    .select("id, created_by, exercise_id, logged_at")
    .eq("id", logId)
    .maybeSingle();
  if (!log || log.created_by !== user.id) return { error: "Registro não encontrado." };
  if (!(await isFromLastWorkout(supabase, log))) return { error: ONLY_LAST_WORKOUT };

  const { data: deleted, error } = await supabase
    .from("exercise_load_logs")
    .delete()
    .eq("id", logId)
    .eq("created_by", user.id)
    .select("id");
  if (error || !deleted?.length) return { error: "Não foi possível apagar o registro." };

  revalidateModule(studentId, "treino");
  return { success: true };
}

// Sessão de cardio realizada (duração e/ou distância), no histórico do exercício.
export async function createCardioLog(
  studentId: string,
  exerciseId: string,
  input: CardioLogInput
) {
  const parsed = cardioLogSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Sua sessão expirou. Entre novamente." };

  const kind = await exerciseKind(supabase, exerciseId);
  if (!kind) return { error: "Exercício não encontrado." };
  if (kind !== "cardio") return { error: "Este é um exercício de musculação. Registre a carga em vez da sessão." };

  const { data: created, error } = await supabase.from("exercise_load_logs").insert({
    exercise_id: exerciseId,
    duration_minutes: parsed.data.durationMinutes ?? null,
    distance_km: parsed.data.distanceKm ?? null,
    // Sempre hoje, no dia de Brasília (o banco usa UTC e viraria o dia às 21h). A data não vem
    // do cliente: o histórico de treino não aceita datas passadas nem futuras.
    logged_at: todayBR(),
    notes: parsed.data.notes || null,
    created_by: user.id,
  }).select("id").single();

  if (error || !created) return { error: "Não foi possível registrar a sessão." };

  await awardSeals(studentId);
  revalidateModule(studentId, "treino");
  return { success: true, id: created.id };
}
