// Colunas da aba "Treino" do modelo de planilha. A mesma lista gera o arquivo do modelo
// (scripts/generate-import-templates.mjs, por meio de workout-columns.json) e é usada pelo leitor
// da planilha, então título e descrição nunca ficam diferentes entre os dois.
import columns from "./workout-columns.json";

export type WorkoutColumnKey =
  | "day"
  | "name"
  | "kind"
  | "sets"
  | "reps"
  | "load"
  | "rest"
  | "minutes"
  | "km"
  | "video"
  | "notes";

export type ImportColumn<K extends string> = {
  key: K;
  // Título da coluna no modelo. Obrigatórias terminam com " *".
  header: string;
  // Outros títulos aceitos (para quem monta a própria planilha).
  aliases: string[];
  required: "sempre" | "forca" | "cardio" | "nao";
  // Linha de descrição, logo abaixo do título, no modelo.
  description: string;
  // Exemplos para a aba "Como preencher".
  examples: string;
};

export const WORKOUT_COLUMNS = columns as ImportColumn<WorkoutColumnKey>[];
