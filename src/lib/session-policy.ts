// Regras de duração da sessão (veja docs/dev/sessao.md). Funções puras: rodam no middleware (borda),
// no navegador e nos testes.
//
// - Tempo máximo: 90 dias desde o login. O banco impõe o mesmo prazo (migração 0041,
//   public.check_session): mudou um, mude o outro.
// - Inatividade: 30 dias sem abrir o app. Só o app impõe (o Supabase só tem isso no plano pago).

const DAY_MS = 24 * 60 * 60 * 1000;

export const SESSION_MAX_AGE_DAYS = 90;
export const INACTIVITY_LIMIT_DAYS = 30;

// Cookie com "<id do usuário>|<último uso em ms>", só para o servidor (httpOnly).
export const ACTIVITY_COOKIE = "gf_atividade";
// O cookie só é regravado de tempos em tempos, não a cada pedido.
export const ACTIVITY_REFRESH_MS = 12 * 60 * 60 * 1000;
// Teto dos navegadores para a validade de um cookie (400 dias).
export const ACTIVITY_COOKIE_MAX_AGE = 400 * 24 * 60 * 60;

// Motivo mostrado na tela de login (/login?sessao=...).
export type SessionEndReason = "encerrada" | "expirada" | "inativa" | "todas" | "chave" | "excluir";
const REASONS: readonly SessionEndReason[] = ["encerrada", "expirada", "inativa", "todas", "chave", "excluir"];

export const SESSION_END_MESSAGES: Record<SessionEndReason, string> = {
  encerrada: "Sua sessão foi encerrada. Entre novamente.",
  expirada: "Por segurança, sua sessão expirou. Entre novamente.",
  inativa: "Você ficou um tempo sem usar o Gideon's. Por segurança, entre novamente.",
  todas: "Você saiu de todos os aparelhos e as chaves de acesso da conta foram removidas.",
  chave: "Entre de novo para criar a sua chave de acesso (Configurações > Conta e segurança).",
  excluir: "Entre de novo para excluir a sua conta (Configurações).",
};

// Ações sensíveis (criar chave de acesso, excluir a conta) exigem ter entrado há pouco.
export const RECENT_LOGIN_MINUTES = 15;

export function isRecentLogin(claims: { amr?: unknown } | null | undefined, now: number): boolean {
  const at = lastAuthenticatedAt(claims);
  return at !== null && now - at <= RECENT_LOGIN_MINUTES * 60 * 1000;
}

// As telas /redefinir-senha e /definir-senha só servem para quem acabou de abrir um link do e-mail
// (recuperação ou convite). O Supabase grava esses acessos no claim "amr" como "otp" (conferido na
// homologação em 18/12/2026); os demais nomes ficam por garantia, caso a versão do Auth mude.
const EMAIL_LINK_METHODS = new Set(["otp", "recovery", "invite", "magiclink"]);
export const EMAIL_LINK_MAX_MINUTES = 15;

export function cameFromRecentEmailLink(claims: { amr?: unknown } | null | undefined, now: number): boolean {
  const amr = claims?.amr;
  if (!Array.isArray(amr)) return false;
  return (amr as AmrEntry[]).some(
    (entry) =>
      typeof entry?.method === "string" &&
      EMAIL_LINK_METHODS.has(entry.method) &&
      typeof entry.timestamp === "number" &&
      Number.isFinite(entry.timestamp) &&
      now - entry.timestamp * 1000 <= EMAIL_LINK_MAX_MINUTES * 60 * 1000 &&
      entry.timestamp * 1000 <= now + 60 * 1000
  );
}

export function parseSessionEndReason(value: string | null | undefined): SessionEndReason | null {
  return REASONS.includes(value as SessionEndReason) ? (value as SessionEndReason) : null;
}

type AmrEntry = { method?: unknown; timestamp?: unknown };

// Início da sessão (ms), pelo claim "amr" do token: guarda quando cada forma de entrar foi usada
// nesta sessão e não muda na renovação. Sem o claim, devolve null (a regra não se aplica).
export function sessionStartedAt(claims: { amr?: unknown } | null | undefined): number | null {
  const amr = claims?.amr;
  if (!Array.isArray(amr)) return null;
  const times = (amr as AmrEntry[])
    .map((entry) => entry?.timestamp)
    .filter((t): t is number => typeof t === "number" && Number.isFinite(t) && t > 0);
  return times.length ? Math.min(...times) * 1000 : null;
}

// Último momento em que a pessoa se identificou nesta sessão (ms): o login mais recente do claim
// "amr" (senha, Google, chave de acesso, link de recuperação). Sem o claim, null.
export function lastAuthenticatedAt(claims: { amr?: unknown } | null | undefined): number | null {
  const amr = claims?.amr;
  if (!Array.isArray(amr)) return null;
  const times = (amr as AmrEntry[])
    .map((entry) => entry?.timestamp)
    .filter((t): t is number => typeof t === "number" && Number.isFinite(t) && t > 0);
  return times.length ? Math.max(...times) * 1000 : null;
}

// Lê o cookie de atividade; só vale para o mesmo usuário.
export function parseActivity(value: string | undefined, userId: string): number | null {
  if (!value) return null;
  const [owner, time] = value.split("|");
  const at = Number(time);
  return owner === userId && Number.isFinite(at) && at > 0 ? at : null;
}

export function activityValue(userId: string, now: number): string {
  return `${userId}|${now}`;
}

// "ok" ou o motivo de encerrar. Sem cookie de atividade (primeiro acesso depois desta mudança ou
// cookie apagado) conta como uso agora: ninguém é derrubado só por isso. Atividade anterior ao
// login atual é de uma sessão antiga (quem volta depois de meses e entra de novo) e não conta.
export function sessionVerdict(input: {
  startedAt: number | null;
  lastActivity: number | null;
  now: number;
}): "ok" | Extract<SessionEndReason, "expirada" | "inativa"> {
  const { startedAt, now } = input;
  const lastActivity =
    input.lastActivity !== null && startedAt !== null && input.lastActivity < startedAt ? null : input.lastActivity;
  if (startedAt !== null && now - startedAt > SESSION_MAX_AGE_DAYS * DAY_MS) return "expirada";
  if (lastActivity !== null && now - lastActivity > INACTIVITY_LIMIT_DAYS * DAY_MS) return "inativa";
  return "ok";
}

export function shouldTouchActivity(lastActivity: number | null, now: number): boolean {
  return lastActivity === null || now - lastActivity >= ACTIVITY_REFRESH_MS;
}
