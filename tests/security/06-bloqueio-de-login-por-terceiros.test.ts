// MÉDIO-01: qualquer pessoa trava o login por e-mail de outra conta mandando tentativas com
// CAPTCHA inválido: o contador por e-mail sobe ANTES de o CAPTCHA ser conferido.
// Volume: 10 tentativas com senha errada e token "x" (IPs distintos no x-real-ip, como chegariam
// de uma botnet) + 1 tentativa da dona com a senha certa. Total: 11 pedidos.
import { describe, expect, it, afterAll } from "vitest";
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { APP, readAccounts, SUPABASE_URL, SERVICE_KEY } from "./_env.mjs";
import { DUMMY_CAPTCHA } from "./_session.mjs";

const a = readAccounts();
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const ips = Array.from({ length: 11 }, (_, i) => `198.51.100.${10 + i}`); // faixa de documentação

function keys(email: string, ip: string) {
  const h = (v: string) => createHmac("sha256", SERVICE_KEY).update(v).digest("hex");
  const e = h(`email:${email.trim().toLowerCase()}`);
  const i = h(`ip:${ip}`);
  return [`ip:${i}`, `ei:${h(`${e}|${i}`)}`, `em:${e}`];
}

async function login(password: string, captchaToken: string, ip: string) {
  const res = await fetch(`${APP}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: APP, "x-real-ip": ip },
    body: JSON.stringify({ email: a.SA.email, password, captchaToken }),
  });
  return { status: res.status, body: await res.json() };
}

describe("MÉDIO-01 — bloqueio do login de outra pessoa", () => {
  afterAll(async () => {
    const all = [...new Set(ips.flatMap((ip) => keys(a.SA.email, ip)))];
    const { error } = await admin.rpc("login_throttle_clear", { p_keys: all });
    console.log(`[T6] limpeza dos contadores: ${error ? "erro " + error.code : "ok"}`);
  });

  it("tentativas com CAPTCHA inválido não podem impedir a dona de entrar", async () => {
    const results: string[] = [];
    for (let i = 0; i < 10; i++) {
      const r = await login("senha-errada-gbrev", "x", ips[i]);
      results.push(`${r.status}:${r.body.error}`);
      await new Promise((res) => setTimeout(res, 1000));
    }
    const owner = await login(a.SA.password, DUMMY_CAPTCHA, ips[10]);
    console.log(`[T6] 10 tentativas do atacante: ${results.join(", ")}; dona com senha certa: HTTP ${owner.status} ${JSON.stringify(owner.body)}`);
    expect(owner.body.ok).toBe(true);
  });
});
