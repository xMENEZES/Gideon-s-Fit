// ALTO-01: sessão roubada vira tomada de conta permanente.
// T2: com uma sessão de MAIS de 15 minutos, a API do Supabase ainda registra uma chave de acesso
//     (a regra dos 15 minutos só existe no navegador). Autenticador de software (_webauthn.mjs).
// T3: a mesma sessão troca a senha sem informar a senha atual (/definir-senha e /redefinir-senha
//     fazem exatamente esta chamada).
// T4: depois da troca de senha e de "Sair de todos os aparelhos", a chave do atacante ainda entra.
// Pré-requisito: tests/security/setup-contas.mjs + sessão antiga de UP gravada em oldSession
// (login feito pelo menos 15 minutos antes).
import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { ACCOUNTS_FILE, APP, ANON_KEY, SUPABASE_URL, readAccounts } from "./_env.mjs";
import { DUMMY_CAPTCHA, actionIds, appLogin, callAction } from "./_session.mjs";
import { createAuthenticator } from "./_webauthn.mjs";

const a = readAccounts();
const authn = createAuthenticator();
const old = a.UP.oldSession as { access_token: string; at: number };

async function auth(path: string, method: string, body: unknown, token?: string) {
  const headers: Record<string, string> = { apikey: ANON_KEY, "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${SUPABASE_URL}/auth/v1${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, json: await res.json().catch(() => null) };
}

describe("ALTO-01 — sessão roubada", () => {
  // T2 e T3: LIMITE DO SUPABASE (risco residual aceito, docs/dev/chave-de-acesso.md e senha-e-login.md).
  // Criar chave e trocar senha vão do navegador direto ao Supabase; com o token, dá para chamar a API
  // sem passar pelo app. Marcados como it.fails: passam enquanto a plataforma permitir e avisam se isso
  // mudar. A defesa que o app garante é o T4 (a reação da vítima corta o acesso).
  it.fails("T2 (limite do Supabase): sessão com mais de 15 min não registra chave de acesso", async () => {
    const ageMin = Math.round((Date.now() - old.at) / 60000);
    const opts = await auth("/passkeys/registration/options", "POST", {}, old.access_token);
    let verify = { status: 0, json: null as unknown };
    if (opts.status === 200) {
      const credential = authn.makeCredential(opts.json.options, APP);
      verify = await auth("/passkeys/registration/verify", "POST", { challenge_id: opts.json.challenge_id, credential }, old.access_token);
    }
    console.log(`[T2] idade da sessão=${ageMin} min; opções=HTTP ${opts.status}; registro=HTTP ${verify.status}`);
    expect(ageMin).toBeGreaterThanOrEqual(15);
    expect(verify.status).not.toBe(200);
  });

  it.fails("T3 (limite do Supabase): a sessão não troca a senha sem a senha atual", async () => {
    const newPassword = `Gb!${Math.random().toString(36).slice(2)}X9z#`;
    const res = await auth("/user", "PUT", { password: newPassword }, old.access_token);
    if (res.status === 200) {
      a.UP.password = newPassword; // mantém o arquivo de contas coerente para a limpeza
      fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(a, null, 2));
    }
    console.log(`[T3] PUT /auth/v1/user {password} só com a sessão -> HTTP ${res.status}${res.json?.error_code ? " " + res.json.error_code : ""}`);
    expect(res.status).not.toBe(200);
  });

  it("T4: após troca de senha e 'Sair de todos', a chave do atacante não entra", async () => {
    // A vítima reage pelo botão do app (Server Action signOutEverywhere em /conta/informacoes),
    // que é o caminho real; o botão remove as chaves de acesso antes de encerrar as sessões.
    const cookie = await appLogin(a.UP);
    const ids = await actionIds(cookie, "/conta/informacoes");
    if (!ids.signOutEverywhere) throw new Error("ação signOutEverywhere não encontrada");
    const res = await callAction(cookie, "/conta/informacoes", ids.signOutEverywhere, []);
    const out = { error: res.status >= 400 ? res.status : null };
    const optsRes = await auth("/passkeys/authentication/options", "POST", { gotrue_meta_security: { captcha_token: DUMMY_CAPTCHA } });
    let verify = { status: 0, json: null as { access_token?: string } | null };
    if (optsRes.status === 200) {
      const credential = authn.getAssertion(optsRes.json.options, APP);
      verify = await auth("/passkeys/authentication/verify", "POST", { challenge_id: optsRes.json.challenge_id, credential });
    }
    const gotSession = !!verify.json?.access_token;
    console.log(`[T4] sair de todos=${out.error ? "erro" : "ok"}; opções=HTTP ${optsRes.status}; login com a chave do atacante=HTTP ${verify.status}; sessão emitida=${gotSession}`);
    expect(gotSession).toBe(false);
  });
});
