// Registra no servidor o último uso da sessão (migração 0043, BAIXO-01 da revisão de 18/12/2026).
// Roda no middleware (borda), no máximo a cada 12 h por sessão (mesmo ritmo do cookie de atividade).
// A regra de 30 dias sem uso passa a valer pelo banco (check_session), e não só pelo cookie, que a
// própria pessoa pode apagar. Usa fetch direto (sem supabase-js) para ficar leve na borda.
//
// Devolve "inactive" quando a sessão ficou mais de 30 dias sem uso (o middleware encerra a sessão).
// Qualquer falha (banco fora do ar, migração ainda não rodada, tempo esgotado) devolve "unknown" e
// não derruba ninguém: o check_session continua sendo a trava de verdade.
export type ActivityStatus = "ok" | "inactive" | "unknown";

const TIMEOUT_MS = 1500;

export async function touchSessionActivity(sessionId: string, userId: string): Promise<ActivityStatus> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return "unknown";
  try {
    const response = await fetch(`${url}/rest/v1/rpc/touch_session_activity`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_session_id: sessionId, p_user_id: userId }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("touch_session_activity falhou:", response.status);
      return "unknown";
    }
    const status = (await response.json()) as unknown;
    return status === "ok" || status === "inactive" ? status : "unknown";
  } catch (error) {
    console.error("touch_session_activity falhou:", (error as Error).name);
    return "unknown";
  }
}
