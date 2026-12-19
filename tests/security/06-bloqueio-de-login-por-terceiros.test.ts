// MÉDIO-01 (corrigido em #73): o contador "mesmo e-mail, de qualquer IP" subia ANTES de o Supabase
// conferir o CAPTCHA, então tentativas com token falso travavam o login da dona.
// Na HOMOLOGAÇÃO o CAPTCHA usa a chave de teste da Cloudflare, que aprova qualquer token: lá o token
// falso chega ao Supabase como válido. Por isso o teste usa o mesmo princípio com uma recusa que não é
// de senha: 10 tentativas com a senha CERTA de uma conta temporária ainda não confirmada (o Supabase recusa
// por "e-mail não confirmado", não por senha errada). Antes da correção, isso travava o e-mail;
// depois, só erro de senha conta. Em seguida confirma o e-mail e a dona tem de entrar.
// Volume: 11 pedidos, IPs distintos no x-real-ip (como chegariam de uma botnet).
import { describe, expect, it, afterAll } from "vitest";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { APP, readAccounts, SUPABASE_URL, SERVICE_KEY } from "./_env.mjs";
import { DUMMY_CAPTCHA } from "./_session.mjs";

readAccounts(); // aborta se o setup não rodou
const TEMP_EMAIL = "gbrev-t6@example.test";
const TEMP_PASSWORD = `Gb!${Math.random().toString(36).slice(2)}Aa1`;
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const ips = Array.from({ length: 11 }, (_, i) => `198.51.100.${10 + i}`); // faixa de documentação

function keys(email: string, ip: string) {
  const h = (v: string) => createHmac("sha256", SERVICE_KEY).update(v).digest("hex");
  const e = h(`email:${email.trim().toLowerCase()}`);
  const i = h(`ip:${ip}`);
  return [`ip:${i}`, `ei:${h(`${e}|${i}`)}`, `em:${e}`];
}

async function login(email: string, password: string, captchaToken: string, ip: string) {
  const res = await fetch(`${APP}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: APP, "x-real-ip": ip },
    body: JSON.stringify({ email, password, captchaToken }),
  });
  return { status: res.status, body: await res.json() };
}

describe("MÉDIO-01 — bloqueio do login de outra pessoa", () => {
  afterAll(async () => {
    const all = [...new Set(ips.flatMap((ip) => keys(TEMP_EMAIL, ip)))];
    const { error } = await admin.rpc("login_throttle_clear", { p_keys: all });
    console.log(`[T6] limpeza dos contadores: ${error ? "erro " + error.code : "ok"}`);
  });

  it("recusas que não são de senha não podem impedir a dona de entrar", async () => {
    const { data: created, error } = await admin.auth.admin.createUser({ email: TEMP_EMAIL, password: TEMP_PASSWORD, email_confirm: false });
    if (error || !created.user) throw new Error("conta temporária: " + error?.message);
    try {
      const results: string[] = [];
      for (let i = 0; i < 10; i++) {
        const r = await login(TEMP_EMAIL, TEMP_PASSWORD, DUMMY_CAPTCHA, ips[i]);
        results.push(`${r.status}:${r.body.error}`);
        await new Promise((res) => setTimeout(res, 300));
      }
      await admin.auth.admin.updateUserById(created.user.id, { email_confirm: true });
      const owner = await login(TEMP_EMAIL, TEMP_PASSWORD, DUMMY_CAPTCHA, ips[10]);
      console.log(`[T6] 10 recusas (e-mail não confirmado): ${results.join(", ")}; dona depois: HTTP ${owner.status} ${JSON.stringify(owner.body)}`);
      expect(owner.body.ok).toBe(true);
    } finally {
      await admin.auth.admin.deleteUser(created.user.id);
    }
  });
});
