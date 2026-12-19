// ALTO-01 (parte): a exclusão definitiva da conta exigia só digitar o e-mail, que quem está com a
// sessão já enxerga. Uma sessão "emprestada" apagava a conta sem senha. Correção: exigir login nos
// últimos 15 minutos, conferido no servidor. O teste usa uma sessão de SB criada no setup (rode-o
// 15 a 60 min depois de setup-contas.mjs).
import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { readAccounts, SUPABASE_URL, SERVICE_KEY } from "./_env.mjs";
import { actionIds, callAction, actionResult, cookieFromSession } from "./_session.mjs";

const a = readAccounts();
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

describe("ALTO-01 — exclusão de conta sem reautenticação", () => {
  it("deleteMyAccount com sessão de mais de 15 min é recusada", async () => {
    const old = a.SB.oldSession as { session: unknown; at: number };
    const ageMin = Math.round((Date.now() - old.at) / 60000);
    const cookie = cookieFromSession(old.session);
    const page = "/conta/informacoes";
    const ids = await actionIds(cookie, page);
    const result = actionResult((await callAction(cookie, page, ids.deleteMyAccount, [a.SB.email])).text);
    const still = await admin.auth.admin.getUserById(a.SB.id);
    console.log(`[T13] idade da sessão=${ageMin} min; resposta=${JSON.stringify(result)}; conta SB ainda existe=${!!still.data?.user}`);
    expect(ageMin).toBeGreaterThanOrEqual(15);
    expect(still.data?.user).toBeTruthy();
  });
});
