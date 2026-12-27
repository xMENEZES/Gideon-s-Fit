// Textos do registro de um exercício no card do treino ("Última vez" / "Hoje") e os valores que o
// formulário e o botão "Igual à última" copiam do último registro. Funções puras.
import { formatCardioAmount } from "@/lib/cardio";
import { equipmentLabel, isLoadEquipment, type LoadEquipment } from "@/lib/equipment";
import { loadText } from "@/lib/load-format";
import { loadPairs, pairsText } from "@/lib/load-rows";

export type StrengthLog = {
  weight_kg: number;
  weight_text?: string | null;
  reps_done?: number | null;
  reps_text?: string | null;
  sets_done?: number | null;
  equipment?: string | null;
};

export type CardioLog = { duration_minutes: number | null; distance_km: number | null };

// "3 × 12 · 22,5 kg · Halter"; sem repetições: "3 séries · 22,5 kg"; sem séries: "22,5 kg x 12".
// Mais de um peso: "20×12 · 25×10 kg · Halter" (cada peso com as suas repetições).
export function strengthSummary(log: StrengthLog): string {
  const pairs = loadPairs(log);
  if (pairs) {
    const equipmentText = equipmentLabel(log.equipment);
    return equipmentText ? `${pairsText(pairs)} · ${equipmentText}` : pairsText(pairs);
  }
  const reps = log.reps_text ?? (log.reps_done != null ? String(log.reps_done) : "");
  const kg = `${loadText(log)} kg`;
  let main: string;
  if (log.sets_done && reps) main = `${log.sets_done} × ${reps} · ${kg}`;
  else if (log.sets_done) main = `${log.sets_done} ${log.sets_done === 1 ? "série" : "séries"} · ${kg}`;
  else main = reps ? `${kg} x ${reps}` : kg;
  const equipment = equipmentLabel(log.equipment);
  return equipment ? `${main} · ${equipment}` : main;
}

export function cardioSummary(log: CardioLog): string {
  return formatCardioAmount(log.duration_minutes, log.distance_km);
}

// Valores do último registro para preencher o formulário (vírgula decimal, como a pessoa digita).
export function strengthPrefill(log: StrengthLog): {
  weightKg: string;
  repsDone: string;
  setsDone: string;
  equipment: LoadEquipment | null;
} {
  return {
    weightKg: (log.weight_text ?? String(log.weight_kg)).replace(/(\d)\.(\d)/g, "$1,$2"),
    repsDone: log.reps_text ?? (log.reps_done != null ? String(log.reps_done) : ""),
    setsDone: log.sets_done != null ? String(log.sets_done) : "",
    equipment: isLoadEquipment(log.equipment) ? log.equipment : null,
  };
}

// O mesmo registro de novo ("Igual à última"), no formato que as ações de registro recebem.
export function repeatStrength(log: StrengthLog) {
  const prefill = strengthPrefill(log);
  return {
    weightKg: prefill.weightKg,
    repsDone: prefill.repsDone || undefined,
    setsDone: log.sets_done ?? undefined,
    equipment: prefill.equipment ?? undefined,
  };
}

export function repeatCardio(log: CardioLog) {
  return {
    durationMinutes: log.duration_minutes ?? undefined,
    distanceKm: log.distance_km ?? undefined,
  };
}
