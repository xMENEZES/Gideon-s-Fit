// Importação de treino por planilha (sem IA): transforma as linhas lidas da planilha num rascunho de
// protocolo (dias e exercícios, tudo em texto, para a tela de revisão editar) e lista o que precisa
// de correção. Nada aqui grava no banco. Quem confere de verdade é `exerciseSchema`, o mesmo do
// formulário de exercício, chamado na revisão e de novo no servidor antes de gravar.
// Regras e motivos em docs/dev/importacao.md.
import { z } from "zod";
import { exerciseSchema, workoutDaySchema, type ExerciseInput } from "@/lib/validations/workout.schema";
import { normalizeName, type CatalogItem } from "@/lib/exercise-catalog";
import { WORKOUT_COLUMNS, type WorkoutColumnKey } from "@/lib/import/workout-columns";

export const IMPORT_MAX_DAYS = 14;
export const IMPORT_MAX_EXERCISES_PER_DAY = 40;
export const IMPORT_MAX_ROWS = 2000;
// Até onde procurar a linha de títulos (quem monta a própria planilha às vezes põe um cabeçalho).
const HEADER_SEARCH_ROWS = 20;

export type ExerciseKind = "strength" | "cardio";

export type DraftExercise = {
  // Linha da planilha (contando a partir de 1, como no Excel); nulo se foi incluído na revisão.
  row: number | null;
  kind: ExerciseKind;
  name: string;
  sets: string;
  reps: string;
  load: string;
  rest: string;
  minutes: string;
  km: string;
  video: string;
  notes: string;
  // Tipo do treino (etiqueta livre: Força, Resistência, Funcional...).
  category: string;
  // Nome parecido do catálogo, sugerido quando o nome não está nele.
  suggestion?: string;
};

export type DraftDay = { name: string; exercises: DraftExercise[] };

export type ImportNotice = { row: number | null; message: string };

export type ParseResult =
  | { ok: true; days: DraftDay[]; notices: ImportNotice[] }
  | { ok: false; error: string };

// Linha lida da planilha: o texto de cada célula e, para o Excel, quais células eram data.
export type SheetRow = { cells: string[]; dateColumns?: number[] };

const DRAFT_FIELDS = ["name", "category", "sets", "reps", "load", "rest", "minutes", "km", "video", "notes"] as const;
export type DraftField = (typeof DRAFT_FIELDS)[number];

// ---------------------------------------------------------------------------------------------
// Títulos das colunas
// ---------------------------------------------------------------------------------------------

// "Carga (kg) *" -> "carga kg": sem acento, sem asterisco, parênteses e pontuação.
export function normalizeHeader(value: string): string {
  return normalizeName(value.replace(/[*()[\]:.\-_/]/g, " "));
}

const HEADER_LOOKUP = new Map<string, WorkoutColumnKey>();
for (const column of WORKOUT_COLUMNS) {
  for (const name of [column.header, ...column.aliases]) {
    const key = normalizeHeader(name);
    if (!HEADER_LOOKUP.has(key)) HEADER_LOOKUP.set(key, column.key);
  }
}

const DESCRIPTIONS = new Map<WorkoutColumnKey, string>(
  WORKOUT_COLUMNS.map((column) => [column.key, normalizeName(column.description)])
);

function mapHeader(cells: string[]): Map<WorkoutColumnKey, number> {
  const map = new Map<WorkoutColumnKey, number>();
  cells.forEach((cell, index) => {
    const key = HEADER_LOOKUP.get(normalizeHeader(cell));
    if (key && !map.has(key)) map.set(key, index);
  });
  return map;
}

// ---------------------------------------------------------------------------------------------
// Conversão de cada célula
// ---------------------------------------------------------------------------------------------

function clean(value: string | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

// Número inteiro escrito de vários jeitos: "3", "3.0", "3,0", "3 séries", "20 min".
export function normalizeInteger(value: string): string {
  const match = clean(value).match(/^(\d+)(?:[.,]0+)?(?:\s*[a-zçãéêíóú.]+)?$/i);
  return match ? String(Number(match[1])) : clean(value);
}

// Número com casas decimais: "12,5", "12.5", "12,5 kg", "5 km".
export function normalizeDecimal(value: string): string {
  const match = clean(value).match(/^(\d+(?:[.,]\d+)?)(?:\s*[a-z.]+)?$/i);
  return match ? String(Number(match[1].replace(",", "."))) : clean(value);
}

// Descanso em segundos: "90", "90s", "90 seg", "1:30", "1'30", "1'30\"", "1 min", "1min30", "2m".
export function normalizeRest(value: string): string {
  const text = clean(value).toLowerCase().replace(/[’`´]/g, "'").replace(/”|''/g, '"');
  if (text === "") return "";
  let match = text.match(/^(\d+)\s*(?:s|seg|segs|segundo|segundos|")?$/);
  if (match) return String(Number(match[1]));
  match = text.match(/^(\d+)\s*(?::|'|m|min|mins|minuto|minutos)\s*(\d{1,2})?\s*(?:s|seg|segundos|")?$/);
  if (match) {
    const seconds = Number(match[1]) * 60 + Number(match[2] ?? 0);
    return String(seconds);
  }
  return clean(value);
}

// Tipos que já dizem como registrar. Qualquer outro tipo (Resistência, Funcional, HIIT...) é aceito
// como etiqueta, e o jeito de registrar vem das colunas preenchidas.
const STRENGTH_WORDS = new Set(["forca", "musculacao", "strength", "f", "hipertrofia"]);
const CARDIO_WORDS = new Set(["cardio", "aerobico", "aerobio", "c", "cardiovascular"]);

function categoryFromCell(value: string): { category: string; hint: ExerciseKind | null } {
  const text = normalizeName(value);
  if (text === "") return { category: "", hint: null };
  // Abreviações de uma letra viram o nome completo.
  if (text === "f") return { category: "Força", hint: "strength" };
  if (text === "c") return { category: "Cardio", hint: "cardio" };
  return {
    category: value,
    hint: STRENGTH_WORDS.has(text) ? "strength" : CARDIO_WORDS.has(text) ? "cardio" : null,
  };
}

// ---------------------------------------------------------------------------------------------
// Leitura das linhas
// ---------------------------------------------------------------------------------------------

export function parseWorkoutRows(rows: SheetRow[]): ParseResult {
  const headerIndex = rows
    .slice(0, HEADER_SEARCH_ROWS)
    .findIndex((row) => {
      const map = mapHeader(row.cells);
      return map.has("day") && map.has("name");
    });
  if (headerIndex === -1) {
    return {
      ok: false,
      error:
        "Não foi possível identificar os títulos das colunas. Use o modelo de planilha do Gideon's ou inclua, na primeira linha, pelo menos as colunas Dia e Exercício.",
    };
  }

  const columns = mapHeader(rows[headerIndex].cells);
  if (rows.length - headerIndex - 1 > IMPORT_MAX_ROWS) {
    return { ok: false, error: `A planilha ultrapassa ${IMPORT_MAX_ROWS} linhas. Divida o treino em arquivos menores.` };
  }

  const notices: ImportNotice[] = [];
  const days: DraftDay[] = [];
  const dayByName = new Map<string, DraftDay>();
  let currentDay: DraftDay | null = null;

  for (let index = headerIndex + 1; index < rows.length; index++) {
    const row = rows[index];
    const rowNumber = index + 1;
    const get = (key: WorkoutColumnKey) => {
      const column = columns.get(key);
      return column === undefined ? "" : clean(row.cells[column]);
    };

    const values = Object.fromEntries(WORKOUT_COLUMNS.map((c) => [c.key, get(c.key)])) as Record<
      WorkoutColumnKey,
      string
    >;
    const filled = WORKOUT_COLUMNS.filter((c) => values[c.key] !== "");
    if (filled.length === 0) continue;
    // A linha de descrição do modelo (logo abaixo dos títulos) não é exercício.
    if (filled.every((c) => normalizeName(values[c.key]) === DESCRIPTIONS.get(c.key))) continue;

    if (values.day !== "") {
      // "A", "B"...: o app pede pelo menos 2 letras no nome do dia, então vira "Treino A".
      const dayName = values.day.length === 1 ? `Treino ${values.day.toUpperCase()}` : values.day;
      const key = normalizeName(dayName);
      currentDay = dayByName.get(key) ?? null;
      if (!currentDay) {
        currentDay = { name: dayName, exercises: [] };
        dayByName.set(key, currentDay);
        days.push(currentDay);
      }
    } else if (!currentDay) {
      notices.push({ row: rowNumber, message: "A primeira linha de exercícios precisa do nome do Dia." });
      currentDay = { name: "", exercises: [] };
      dayByName.set("", currentDay);
      days.push(currentDay);
    }

    let sets = values.sets;
    let reps = values.reps;
    // "3x12" numa coluna só: separa em séries e repetições.
    const combined = (sets !== "" && reps === "" ? sets : reps !== "" && sets === "" ? reps : "").match(
      /^(\d{1,2})\s*[x×]\s*(.+)$/i
    );
    if (combined) {
      sets = combined[1];
      reps = combined[2].trim();
    }

    const dateColumns = new Set(row.dateColumns ?? []);
    const repsColumn = columns.get("reps");
    if (repsColumn !== undefined && dateColumns.has(repsColumn)) {
      notices.push({
        row: rowNumber,
        message: `O Excel converteu as repetições em data ("${reps}"). Corrija na revisão. No modelo do Gideon's, essa coluna já vem formatada como texto.`,
      });
    }

    // Como registrar: pelo tipo, quando ele diz (Força, Cardio); senão, pelas colunas preenchidas
    // (Séries/Repetições = séries e repetições; só Minutos/Km = tempo ou distância).
    const { category, hint } = categoryFromCell(values.kind);
    const hasStrength = sets !== "" || reps !== "";
    const hasCardio = values.minutes !== "" || values.km !== "";
    const kind: ExerciseKind = hint ?? (!hasStrength && hasCardio ? "cardio" : "strength");

    currentDay.exercises.push({
      row: rowNumber,
      kind,
      name: values.name,
      sets: normalizeInteger(sets),
      reps,
      load: normalizeDecimal(values.load),
      rest: normalizeRest(values.rest),
      minutes: normalizeInteger(values.minutes),
      km: normalizeDecimal(values.km),
      video: values.video,
      notes: values.notes,
      category: category.slice(0, 80),
    });
  }

  if (days.length === 0) {
    return { ok: false, error: "A planilha não tem nenhum exercício preenchido abaixo dos títulos." };
  }

  return { ok: true, days, notices };
}

// ---------------------------------------------------------------------------------------------
// Conferência (revisão e servidor)
// ---------------------------------------------------------------------------------------------

export function toExerciseInput(exercise: DraftExercise) {
  return {
    kind: exercise.kind,
    name: exercise.name,
    sets: exercise.sets,
    reps: exercise.reps,
    recommendedLoadKg: exercise.load,
    restSeconds: exercise.rest,
    targetMinutes: exercise.minutes,
    targetDistanceKm: exercise.km,
    videoUrl: exercise.video,
    notes: exercise.notes,
    category: exercise.category,
  };
}

const FIELD_BY_PATH: Record<string, DraftField> = {
  name: "name",
  sets: "sets",
  reps: "reps",
  recommendedLoadKg: "load",
  restSeconds: "rest",
  targetMinutes: "minutes",
  targetDistanceKm: "km",
  videoUrl: "video",
  notes: "notes",
  category: "category",
};

// Carga recomendada: o banco guarda até 9999,99 kg.
const LOAD_MAX = 9999.99;

export type ExerciseErrors = Partial<Record<DraftField, string>>;

export function exerciseErrors(exercise: DraftExercise): ExerciseErrors {
  const errors: ExerciseErrors = {};
  const parsed = exerciseSchema.safeParse(toExerciseInput(exercise));
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = FIELD_BY_PATH[String(issue.path[0])];
      if (field && !errors[field]) {
        // O zod diz "Invalid input" quando o texto não é número; aqui a mensagem é em português.
        errors[field] = /invalid|expected/i.test(issue.message) ? "Use apenas números" : issue.message;
      }
    }
  } else if (exercise.kind === "strength" && (parsed.data.recommendedLoadKg ?? 0) > LOAD_MAX) {
    errors.load = "Máximo 9999,99 kg";
  }
  return errors;
}

export function dayNameError(name: string): string | null {
  const parsed = workoutDaySchema.safeParse({ name: name.trim() });
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Nome inválido");
}

// Problemas que não são de um campo só: quantidade de dias e de exercícios.
export function structureErrors(days: DraftDay[]): string[] {
  const errors: string[] = [];
  if (days.length === 0) errors.push("O treino precisa de pelo menos um dia.");
  if (days.length > IMPORT_MAX_DAYS) {
    errors.push(`O treino tem ${days.length} dias, mas o limite é ${IMPORT_MAX_DAYS}. Remova dias na revisão.`);
  }
  days.forEach((day) => {
    if (day.exercises.length === 0) errors.push(`O dia "${day.name || "sem nome"}" não tem exercícios.`);
    if (day.exercises.length > IMPORT_MAX_EXERCISES_PER_DAY) {
      errors.push(
        `O dia "${day.name || "sem nome"}" tem ${day.exercises.length} exercícios; o limite é ${IMPORT_MAX_EXERCISES_PER_DAY}.`
      );
    }
  });
  return errors;
}

export function countDraftErrors(days: DraftDay[]): number {
  let total = structureErrors(days).length;
  for (const day of days) {
    if (dayNameError(day.name)) total++;
    for (const exercise of day.exercises) total += Object.keys(exerciseErrors(exercise)).length;
  }
  return total;
}

// ---------------------------------------------------------------------------------------------
// Gravação: o que o servidor recebe da revisão (não confiável) e o que vai para o banco
// ---------------------------------------------------------------------------------------------

const draftText = (max: number) => z.string().max(max);

const draftExerciseSchema = z.object({
  row: z.number().int().nullable(),
  kind: z.enum(["strength", "cardio"]),
  name: draftText(200),
  sets: draftText(40),
  reps: draftText(80),
  load: draftText(40),
  rest: draftText(40),
  minutes: draftText(40),
  km: draftText(40),
  video: draftText(2100),
  notes: draftText(1100),
  category: draftText(80),
  suggestion: z.string().max(200).optional(),
});

export const importWorkoutDraftSchema = z
  .array(z.object({ name: draftText(120), exercises: z.array(draftExerciseSchema).max(IMPORT_MAX_EXERCISES_PER_DAY) }))
  .max(IMPORT_MAX_DAYS);

export type WorkoutPayloadExercise = {
  kind: ExerciseKind;
  name: string;
  sets: number | null;
  reps: string | null;
  rest_seconds: number | null;
  recommended_load_kg: number | null;
  target_minutes: number | null;
  target_distance_km: number | null;
  video_url: string | null;
  notes: string | null;
  category: string | null;
};
export type WorkoutPayloadDay = { name: string; exercises: WorkoutPayloadExercise[] };

function payloadExercise(data: ExerciseInput): WorkoutPayloadExercise {
  const common = {
    kind: data.kind,
    name: data.name.trim(),
    video_url: data.videoUrl || null,
    notes: data.notes?.trim() || null,
    category: data.category?.trim() || null,
  };
  if (data.kind === "cardio") {
    return {
      ...common,
      sets: null,
      reps: null,
      rest_seconds: null,
      recommended_load_kg: null,
      target_minutes: data.targetMinutes ?? null,
      target_distance_km: data.targetDistanceKm ?? null,
    };
  }
  return {
    ...common,
    sets: data.sets ?? null,
    reps: data.reps ?? null,
    rest_seconds: data.restSeconds ?? null,
    recommended_load_kg: data.recommendedLoadKg ?? null,
    target_minutes: null,
    target_distance_km: null,
  };
}

// Confere tudo de novo e monta o que a função do banco recebe. Qualquer erro impede a gravação.
export function buildWorkoutPayload(rawDays: unknown): { days: WorkoutPayloadDay[] } | { error: string } {
  const parsed = importWorkoutDraftSchema.safeParse(rawDays);
  if (!parsed.success) return { error: "Dados da importação inválidos. Envie a planilha de novo." };

  const days = parsed.data;
  const structure = structureErrors(days);
  if (structure.length > 0) return { error: structure[0] };

  const payload: WorkoutPayloadDay[] = [];
  for (const day of days) {
    const nameError = dayNameError(day.name);
    if (nameError) return { error: `Dia "${day.name}": ${nameError}` };
    const exercises: WorkoutPayloadExercise[] = [];
    for (const exercise of day.exercises) {
      const errors = exerciseErrors(exercise);
      const first = Object.values(errors)[0];
      if (first) return { error: `"${exercise.name || "Exercício sem nome"}" (${day.name}): ${first}` };
      exercises.push(payloadExercise(exerciseSchema.parse(toExerciseInput(exercise))));
    }
    payload.push({ name: day.name.trim(), exercises });
  }
  return { days: payload };
}

// ---------------------------------------------------------------------------------------------
// Sugestão de nome do catálogo
// ---------------------------------------------------------------------------------------------

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const above = previous[j];
      previous[j] = Math.min(previous[j] + 1, previous[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = above;
    }
  }
  return previous[b.length];
}

// Nome do catálogo bem parecido com o da planilha (erro de digitação, acento, plural), ou nulo.
// Nome que já está no catálogo não recebe sugestão.
export function suggestCatalogName(items: CatalogItem[], name: string): string | null {
  const wanted = normalizeName(name);
  if (wanted.length < 4) return null;
  const limit = Math.min(3, Math.max(1, Math.floor(wanted.length * 0.15)));
  let best: { name: string; distance: number } | null = null;
  for (const item of items) {
    const candidate = normalizeName(item.name);
    if (candidate === wanted) return null;
    if (Math.abs(candidate.length - wanted.length) > limit) continue;
    const distance = editDistance(wanted, candidate);
    if (distance <= limit && (!best || distance < best.distance)) best = { name: item.name, distance };
  }
  return best?.name ?? null;
}

export function withCatalogSuggestions(days: DraftDay[], items: CatalogItem[]): DraftDay[] {
  return days.map((day) => ({
    ...day,
    exercises: day.exercises.map((exercise) => {
      const suggestion = exercise.kind === "strength" ? suggestCatalogName(items, exercise.name) : null;
      return suggestion ? { ...exercise, suggestion } : exercise;
    }),
  }));
}

export function emptyDraftExercise(kind: ExerciseKind = "strength"): DraftExercise {
  return { row: null, kind, name: "", sets: "", reps: "", load: "", rest: "", minutes: "", km: "", video: "", notes: "", category: "" };
}

export { DRAFT_FIELDS };
