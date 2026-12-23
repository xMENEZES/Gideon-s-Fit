// Períodos em que uma tela (Treino ou Dieta) ficou desligada (module_off_periods, migração 0046).
// Nesses dias o Status não avalia aquela tela: o dia fica só com o contorno, fora dos totais, e o
// detalhe do dia não mostra a parte dela. O que foi feito antes de desligar continua para consulta.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/types/database.types";

export type OffRange = { from: string; to: string | null };
export type OffRanges = { workout: OffRange[]; diet: OffRange[] };

export const NO_OFF_RANGES: OffRanges = { workout: [], diet: [] };

// O dia (YYYY-MM-DD) cai num período desligado? `to` nulo = ainda desligada.
export function isOffDay(ranges: OffRange[] | undefined, date: string): boolean {
  return !!ranges?.some((range) => date >= range.from && (range.to === null || date <= range.to));
}

// A tela está desligada agora (há um período aberto que já começou)?
export function isOffNow(ranges: OffRange[] | undefined, today: string): boolean {
  return !!ranges?.some((range) => range.to === null && range.from <= today);
}

type Row = { student_id: string; module: string; from_date: string; to_date: string | null };

function group(rows: Row[]): Map<string, OffRanges> {
  const byStudent = new Map<string, OffRanges>();
  for (const row of rows) {
    const current = byStudent.get(row.student_id) ?? { workout: [], diet: [] };
    if (row.module === "workout" || row.module === "diet") {
      current[row.module].push({ from: row.from_date, to: row.to_date });
    }
    byStudent.set(row.student_id, current);
  }
  return byStudent;
}

// Períodos de um plano. Erro vira "nenhum período" (o Status continua abrindo, como antes).
export async function loadOffRanges(supabase: SupabaseClient<Database>, studentId: string): Promise<OffRanges> {
  const { data } = await supabase
    .from("module_off_periods")
    .select("student_id, module, from_date, to_date")
    .eq("student_id", studentId);
  return group((data ?? []) as Row[]).get(studentId) ?? NO_OFF_RANGES;
}

// Períodos de todos os planos que a pessoa pode ver (o RLS limita aos alunos do profissional).
export async function loadOffRangesByStudent(supabase: SupabaseClient<Database>): Promise<Map<string, OffRanges>> {
  const { data } = await supabase.from("module_off_periods").select("student_id, module, from_date, to_date");
  return group((data ?? []) as Row[]);
}
