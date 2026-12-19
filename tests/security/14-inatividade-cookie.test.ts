// BAIXO-01 (corrigido em #80, migração 0043): a regra de 30 dias de inatividade dependia só de um
// cookie que o cliente controla (sem o cookie = "usada agora"; com data futura = regra desligada).
// Agora o servidor guarda o último uso (session_activity) e o check_session recusa a sessão parada há
// mais de 30 dias, com ou sem cookie.
import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { APP, readAccounts, SUPABASE_URL, SERVICE_KEY } from "./_env.mjs";
import { appLogin } from "./_session.mjs";

const a = readAccounts();
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const DAY = 86_400_000;
const PAGE = "/meu-plano/treino";

async function get(cookie: string) {
  const res = await fetch(APP + PAGE, { headers: { Cookie: cookie }, redirect: "manual" });
  return { status: res.status, location: res.headers.get("location") ?? "" };
}

async function ageServerActivity(userId: string, days: number) {
  await admin
    .from("session_activity")
    .update({ last_seen: new Date(Date.now() - days * DAY).toISOString() })
    .eq("user_id", userId);
}

describe("BAIXO-01 — inatividade imposta pelo servidor", () => {
  it("sessão parada há 31 dias no servidor é encerrada mesmo sem o cookie de atividade", async () => {
    const session = await appLogin(a.UP);
    const first = await get(session); // registra o uso no servidor
    await ageServerActivity(a.UP.id, 31);
    const r = await get(session);
    console.log(`[T14] 1º acesso -> ${first.status}; sem cookie, servidor com 31 dias -> ${r.status} ${r.location}`);
    expect(first.status).toBe(200);
    expect(r.status).toBe(307);
    expect(r.location).toContain("/login");
  });

  it("cookie com data futura não salva a sessão parada no servidor", async () => {
    const session = await appLogin(a.UP);
    await get(session);
    await ageServerActivity(a.UP.id, 31);
    const r = await get(`${session}; gf_atividade=${a.UP.id}|${Date.now() + 3650 * DAY}`);
    console.log(`[T14] cookie com data +10 anos, servidor com 31 dias -> ${r.status} ${r.location}`);
    expect(r.status).toBe(307);
    expect(r.location).toContain("/login");
  });
});
