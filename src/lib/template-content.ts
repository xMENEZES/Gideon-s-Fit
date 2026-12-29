import type { ProtocolType } from "@/lib/types/database.types";

// Um modelo (ou o protocolo de outro aluno) sem nenhum dia de treino ou sem nenhuma refeição não
// pode ser atribuído: o aluno ficaria com um protocolo vazio e o atual dele iria para o histórico.

export function contentTable(type: ProtocolType) {
  return type === "workout" ? ("workout_days" as const) : ("meals" as const);
}

export function emptySourceMessage(type: ProtocolType, kind: "template" | "student" = "template") {
  if (kind === "student") {
    return type === "workout"
      ? "O protocolo desse aluno ainda não tem dias de treino."
      : "O protocolo desse aluno ainda não tem refeições.";
  }
  return type === "workout"
    ? "Este modelo ainda não tem dias de treino. Adicione pelo menos um dia antes de atribuir."
    : "Este modelo ainda não tem refeições. Adicione pelo menos uma refeição antes de atribuir.";
}

// Conta as linhas da tabela de conteúdo de um protocolo (no servidor, uma consulta ao Supabase).
export type CountRows = (
  table: "workout_days" | "meals",
  protocolId: string
) => PromiseLike<{ count: number | null; error: unknown }>;

// true = tem conteúdo; false = vazio; null = não foi possível conferir.
export async function sourceHasContent(
  countRows: CountRows,
  protocolId: string,
  type: ProtocolType
): Promise<boolean | null> {
  const { count, error } = await countRows(contentTable(type), protocolId);
  if (error) return null;
  return (count ?? 0) > 0;
}
