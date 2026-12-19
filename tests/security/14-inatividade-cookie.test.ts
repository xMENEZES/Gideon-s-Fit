// BAIXO-01: a regra de 30 dias de inatividade depende de um cookie que o cliente controla.
// - Sem o cookie, a sessão é tratada como "usada agora".
// - Com data FUTURA no cookie, a regra fica desligada para sempre (o servidor nunca regrava o
//   cookie, porque "agora - futuro" é negativo).
// (O caso "cookie antigo" não dá para simular: atividade anterior ao login atual é ignorada de
// propósito, e o login do teste é de agora.)
import { describe, expect, it } from "vitest";
import { APP, readAccounts } from "./_env.mjs";
import { appLogin } from "./_session.mjs";

const a = readAccounts();
const DAY = 86_400_000;
const PAGE = "/meu-plano/treino";

async function get(cookie: string) {
  const res = await fetch(APP + PAGE, { headers: { Cookie: cookie }, redirect: "manual" });
  const setCookies = res.headers.getSetCookie?.() ?? [];
  return { status: res.status, location: res.headers.get("location"), setsActivity: setCookies.some((c) => c.startsWith("gf_atividade=")) };
}

describe("BAIXO-01 — inatividade imposta só por cookie do cliente", () => {
  it("sem o cookie a sessão segue normalmente (o servidor não tem registro próprio)", async () => {
    const session = await appLogin(a.UP);
    const r = await get(session);
    console.log(`[T14] sem cookie -> ${r.status}; servidor grava cookie novo=${r.setsActivity}`);
    expect(r.status).toBe(200);
  });

  it("cookie com data futura não pode ser aceito (deveria ser regravado com o horário do servidor)", async () => {
    const session = await appLogin(a.UP);
    const r = await get(`${session}; gf_atividade=${a.UP.id}|${Date.now() + 3650 * DAY}`);
    console.log(`[T14] cookie com data +10 anos -> ${r.status}; servidor regravou o cookie=${r.setsActivity}`);
    expect(r.setsActivity).toBe(true);
  });
});
