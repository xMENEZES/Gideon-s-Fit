// BAIXO-02: Server Actions que usam service_role confiam só na conferência local do JWT
// (getClaims) e aceitam o token de uma sessão já encerrada ("Sair"). O banco (check_session,
// migração 0041) recusa o mesmo token, o que prova que a sessão estava mesmo encerrada.
import { describe, expect, it } from "vitest";
import { readAccounts, SUPABASE_URL, ANON_KEY } from "./_env.mjs";
import { supabaseAs, cookieFromSession, actionIds, callAction, actionResult, appLogin } from "./_session.mjs";

const a = readAccounts();
const PAGE = "/conta/configuracoes";

describe("BAIXO-02 — sessão encerrada não pode executar Server Action", () => {
  it("updateOwnModules com o cookie de uma sessão que já fez logout é recusada", async () => {
    const ids = await actionIds(await appLogin(a.UP), PAGE);
    const { client, session } = await supabaseAs(a.UP);
    const cookie = cookieFromSession(session);

    const before = actionResult((await callAction(cookie, PAGE, ids.updateOwnModules, [{ workout: true, diet: true }])).text);
    await client.auth.signOut({ scope: "local" });

    // controle: o PostgREST já recusa o token
    const rest = await fetch(`${SUPABASE_URL}/rest/v1/profiles?select=id&id=eq.${a.UP.id}`, {
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${session.access_token}` },
    });
    const after = actionResult((await callAction(cookie, PAGE, ids.updateOwnModules, [{ workout: true, diet: true }])).text);
    console.log(`[T11] antes do logout=${JSON.stringify(before)}; PostgREST após logout=HTTP ${rest.status}; acao apos logout=${JSON.stringify(after)}`);

    expect(rest.status).toBe(401);
    expect(after?.success).not.toBe(true);
  });
});
