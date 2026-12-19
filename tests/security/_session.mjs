// Ajudantes de sessão para os testes de segurança: login pelo app (cookie), login direto no Supabase
// (token para o PostgREST) e chamada de Server Action pelo protocolo do Next (cabeçalho Next-Action).
import { createClient } from "@supabase/supabase-js";
import { ANON_KEY, APP, COOKIE_NAME, SUPABASE_URL } from "./_env.mjs";

// Chave de site de teste da Cloudflare: o token "fictício" é aceito pela chave secreta de teste.
export const DUMMY_CAPTCHA = "XXXX.DUMMY.TOKEN.XXXX";

function cookiesFrom(res) {
  const raw = res.headers.getSetCookie?.() ?? [];
  return raw.map((c) => c.split(";")[0]).filter((c) => !c.endsWith("="));
}

// Login pela rota do app; devolve o cabeçalho Cookie pronto.
export async function appLogin(account) {
  const res = await fetch(`${APP}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: APP },
    body: JSON.stringify({ email: account.email, password: account.password, captchaToken: DUMMY_CAPTCHA }),
  });
  const body = await res.json().catch(() => null);
  if (!body?.ok) throw new Error(`login falhou (${res.status} ${body?.error ?? ""})`);
  return cookiesFrom(res).join("; ");
}

// Cliente Supabase já logado (para chamar o PostgREST e a API de Auth como a própria pessoa).
export async function supabaseAs(account) {
  const client = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.signInWithPassword({
    email: account.email,
    password: account.password,
    options: { captchaToken: DUMMY_CAPTCHA },
  });
  if (error) throw new Error(`signIn falhou: ${error.code ?? error.message}`);
  return { client, session: data.session };
}

// Cookie de sessão no formato do @supabase/ssr ("base64-" + JSON em base64url), em pedaços de 3180.
export function cookieFromSession(session) {
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  const size = 3180;
  if (value.length <= size) return `${COOKIE_NAME}=${value}`;
  const parts = [];
  for (let i = 0; i * size < value.length; i++) parts.push(`${COOKIE_NAME}.${i}=${value.slice(i * size, (i + 1) * size)}`);
  return parts.join("; ");
}

// Descobre os ids das Server Actions nos scripts que a página entrega ao navegador.
export async function actionIds(cookie, pagePath) {
  const html = await (await fetch(`${APP}${pagePath}`, { headers: { Cookie: cookie }, redirect: "manual" })).text();
  const scripts = [...new Set([...html.matchAll(/(\/_next\/static\/chunks\/[^"'\\ ]+\.js)/g)].map((m) => m[1]))];
  /** @type {Record<string, string>} */
  const ids = {};
  for (const s of scripts) {
    const js = await (await fetch(`${APP}${s}`)).text();
    for (const m of js.matchAll(/"([0-9a-f]{40,})":\{"name":"([A-Za-z0-9_]+)"\}/g)) {
      ids[m[2]] = m[1];
    }
  }
  return ids;
}

// Chama uma Server Action como o navegador faria.
export async function callAction(cookie, pagePath, actionId, args) {
  const res = await fetch(`${APP}${pagePath}`, {
    method: "POST",
    headers: {
      "Next-Action": actionId,
      "Content-Type": "text/plain;charset=UTF-8",
      Accept: "text/x-component",
      Origin: APP,
      Cookie: cookie,
    },
    body: JSON.stringify(args),
    redirect: "manual",
  });
  return { status: res.status, location: res.headers.get("location"), text: await res.text() };
}

// Extrai o retorno ({ success } / { error }) do texto RSC de uma Server Action.
export function actionResult(text) {
  for (const line of text.split("\n")) {
    const m = line.match(/^[0-9a-f]+:(\{.*\})$/);
    if (!m) continue;
    try {
      const obj = JSON.parse(m[1]);
      if ("success" in obj || "error" in obj) return obj;
    } catch {}
  }
  return null;
}
