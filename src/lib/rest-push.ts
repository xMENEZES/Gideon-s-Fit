// Notificação push do fim do descanso (migração 0034): regras puras, sem rede nem banco.
// O app avisa o servidor "o descanso termina em N segundos"; o servidor espera e, se o aviso
// continuar pendente, manda a notificação para os aparelhos inscritos da pessoa.

// Quanto tempo o servidor aceita esperar. Cada aviso mantém uma função do servidor viva até o
// fim do descanso; a rota tem tempo máximo de 300 s, então 240 s deixam margem. Descansos mais
// longos seguem só com o alerta do app aberto.
export const MIN_PUSH_REST_SECONDS = 5;
export const MAX_PUSH_REST_SECONDS = 240;
export const LABEL_MAX = 100;

export type AlarmRequest = { seconds: number; label: string | null };

// Confere o corpo do pedido: `seconds` inteiro entre 5 e 240 e `label` (nome do exercício)
// opcional, que é cortado em 100 caracteres.
export function parseAlarmRequest(input: unknown): AlarmRequest | { error: string } {
  if (typeof input !== "object" || input === null) return { error: "Não foi possível agendar o aviso." };
  const { seconds, label } = input as { seconds?: unknown; label?: unknown };

  if (typeof seconds !== "number" || !Number.isInteger(seconds)) {
    return { error: "Informe os segundos do descanso." };
  }
  if (seconds < MIN_PUSH_REST_SECONDS || seconds > MAX_PUSH_REST_SECONDS) {
    return { error: `O aviso funciona para descansos de ${MIN_PUSH_REST_SECONDS} a ${MAX_PUSH_REST_SECONDS} segundos.` };
  }

  const cleaned = typeof label === "string" ? label.trim().replace(/\s+/g, " ").slice(0, LABEL_MAX) : "";
  return { seconds, label: cleaned || null };
}

// O descanso cabe no aviso por push?
export function canPush(seconds: number): boolean {
  return Number.isInteger(seconds) && seconds >= MIN_PUSH_REST_SECONDS && seconds <= MAX_PUSH_REST_SECONDS;
}

export type PushPayload = { title: string; body: string; url: string; tag: string };

// Conteúdo da notificação. A tag fixa faz um aviso novo substituir o anterior em vez de empilhar.
export function pushPayload(label: string | null): PushPayload {
  return {
    title: "Fim do descanso",
    body: label ? `Hora da próxima série: ${label}.` : "Hora da próxima série.",
    url: "/",
    tag: "rest-timer",
  };
}

// Limite de avisos CRIADOS por hora, por pessoa (além dos 5 pendentes do banco). Cancelar um aviso
// libera a cota de pendentes, mas a função que espera por ele custa até 240 s na Vercel: sem este
// teto, agendar e cancelar em laço prendia centenas de funções (MÉDIO-02 da revisão de 18/12/2026).
// Uso normal: um aviso por série, bem abaixo disso.
export const MAX_ALARMS_PER_HOUR = 60;

// De quanto em quanto tempo a espera confere se o aviso foi cancelado (e termina na hora).
export const ALARM_CHECK_MS = 10_000;

// Próximo cochilo da espera: o que falta, em pedaços de no máximo ALARM_CHECK_MS.
export function nextSleepMs(dueAtIso: string, nowMs: number): number {
  return Math.min(msUntil(dueAtIso, nowMs), ALARM_CHECK_MS);
}

// Servidores de push dos navegadores (Chrome/Edge/Opera via Google, Firefox, Safari, Windows). O
// banco confere a mesma lista (is_known_push_endpoint, migração 0042): sem ela, o servidor faria
// POST em qualquer endereço https:// que alguém cadastrasse (BAIXO-03 da revisão de 18/12/2026).
const KNOWN_PUSH_ENDPOINT =
  /^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)\//;

export function isKnownPushEndpoint(endpoint: string): boolean {
  return KNOWN_PUSH_ENDPOINT.test(endpoint);
}

// Milissegundos que faltam para o horário do aviso (nunca negativo).
export function msUntil(dueAtIso: string, nowMs: number): number {
  const due = Date.parse(dueAtIso);
  return Number.isNaN(due) ? 0 : Math.max(0, due - nowMs);
}
