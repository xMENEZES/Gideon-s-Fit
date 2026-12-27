// Mais de um peso no mesmo exercício (ex.: 20 kg × 12 e depois 25 kg × 10). Na tela cada linha é um
// peso com as repetições feitas com ele; no banco continua o formato de antes: weight_text "20 + 25" e
// reps_text "12 + 10" (o primeiro valor nas colunas numéricas). Funções puras.
import { MAX_CONJUGATED_PARTS, parseLoadValue } from "@/lib/load-values";

export const MAX_LOAD_ROWS = MAX_CONJUGATED_PARTS;

export type LoadRow = { weight: string; reps: string };

type LoggedLoad = {
  weight_kg: number;
  weight_text?: string | null;
  reps_done?: number | null;
  reps_text?: string | null;
};

function splitParts(text: string): string[] {
  return text.split("+").map((part) => part.trim()).filter(Boolean);
}

function toComma(value: string) {
  return value.replace(/(\d)\.(\d)/g, "$1,$2");
}

function weightParts(log: LoggedLoad): string[] {
  return splitParts(log.weight_text ?? String(log.weight_kg));
}

function repsParts(log: LoggedLoad): string[] {
  if (log.reps_text) return splitParts(log.reps_text);
  return log.reps_done != null ? [String(log.reps_done)] : [];
}

// Linhas do formulário a partir de um registro (um peso = uma linha). Pesos com vírgula decimal.
export function rowsFromLog(log: LoggedLoad | null): LoadRow[] {
  if (!log) return [{ weight: "", reps: "" }];
  const weights = weightParts(log);
  const reps = repsParts(log);
  const count = Math.min(Math.max(weights.length, reps.length, 1), MAX_LOAD_ROWS);
  return Array.from({ length: count }, (_, index) => ({
    weight: toComma(weights[index] ?? ""),
    reps: reps[index] ?? "",
  }));
}

// Erro a mostrar antes de enviar (nulo se as linhas estão certas): todo peso é obrigatório; as
// repetições são opcionais, mas com mais de um peso valem para todas as linhas ou para nenhuma.
export function rowsError(rows: LoadRow[]): string | null {
  if (rows.length === 0 || rows.length > MAX_LOAD_ROWS) return "Informe a carga.";
  for (const row of rows) {
    if (!row.weight.trim()) return rows.length > 1 ? "Informe a carga de cada linha." : "Informe a carga.";
    const weight = parseLoadValue(row.weight, "weight");
    if (!weight || weight.text !== null) return "Carga: use só números (ex.: 20 ou 22,5).";
  }
  const filled = rows.filter((row) => row.reps.trim() !== "");
  if (filled.length > 0 && filled.length < rows.length) return "Informe as repetições de cada peso (ou deixe todas em branco).";
  for (const row of filled) {
    const reps = parseLoadValue(row.reps, "reps");
    if (!reps || reps.text !== null) return "Repetições: use números inteiros (ex.: 12).";
  }
  return null;
}

// Linhas no formato que as ações de registro recebem ("20 + 25" / "12 + 10").
export function rowsToInput(rows: LoadRow[]): { weightKg: string; repsDone: string | undefined } {
  const reps = rows.map((row) => row.reps.trim());
  return {
    weightKg: rows.map((row) => row.weight.trim()).join(" + "),
    repsDone: reps.every((value) => value === "") ? undefined : reps.join(" + "),
  };
}

// Pares peso × repetições quando o registro tem mais de um peso e o mesmo número de repetições;
// nulo nos demais casos (um peso só, ou registro antigo com contagens diferentes).
export function loadPairs(log: LoggedLoad): { weight: string; reps: string }[] | null {
  const weights = weightParts(log);
  const reps = repsParts(log);
  if (weights.length < 2 || reps.length !== weights.length) return null;
  return weights.map((weight, index) => ({ weight: toComma(weight), reps: reps[index] }));
}

// "20×12 · 25×10 kg".
export function pairsText(pairs: { weight: string; reps: string }[]): string {
  return `${pairs.map((pair) => `${pair.weight}×${pair.reps}`).join(" · ")} kg`;
}

// Maior peso do registro (o gráfico usa este; a coluna numérica guarda o primeiro digitado).
export function maxWeight(log: { weight_kg: number; weight_text?: string | null }): number {
  if (!log.weight_text) return Number(log.weight_kg);
  const values = splitParts(log.weight_text).map((part) => Number(part.replace(",", ".")));
  const valid = values.filter((value) => Number.isFinite(value));
  return valid.length ? Math.max(...valid) : Number(log.weight_kg);
}
