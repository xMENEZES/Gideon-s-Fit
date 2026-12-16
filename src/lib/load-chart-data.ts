// Dados do gráfico de carga (histórico de um exercício). Regras puras, sem tela.

export type LoadChartLog = {
  logged_at: string;
  weight_kg: number;
  // Exercício conjugado: o texto completo ("10 + 15"); o gráfico usa o primeiro valor.
  weight_text?: string | null;
};

export type LoadChartPoint = {
  // Data do dia treinado, "dd/mm", mostrada embaixo de cada ponto.
  date: string;
  carga: number;
  texto: string;
  // Valor escrito sobre o ponto, no formato brasileiro ("42,5"; conjugado: "10 + 15").
  rotulo: string;
};

const DATE_FORMAT = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "UTC",
});

// `logged_at` é uma data (sem horário). Formatar em UTC evita perder um dia quando o fuso do
// navegador fica atrás de UTC (ex.: Brasil).
export function formatChartDate(loggedAt: string): string {
  return DATE_FORMAT.format(new Date(loggedAt));
}

export function toChartData(logs: LoadChartLog[]): LoadChartPoint[] {
  return logs.map((log) => ({
    date: formatChartDate(log.logged_at),
    carga: log.weight_kg,
    texto: log.weight_text ?? String(log.weight_kg),
    rotulo: pointLabel(log),
  }));
}

const NUMBER_FORMAT = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });

// Peso mostrado sobre cada ponto do gráfico: número com vírgula; o conjugado mostra o texto todo.
export function pointLabel(log: Pick<LoadChartLog, "weight_kg" | "weight_text">): string {
  const text = log.weight_text?.trim();
  if (text && text !== String(log.weight_kg)) return text.replace(/(\d)\.(\d)/g, "$1,$2");
  return NUMBER_FORMAT.format(log.weight_kg);
}
