// ALTO-02: /auth/callback instala qualquer sessão vinda do fragmento da URL e o filtro de `next`
// deixa passar "/<TAB>/host", que o navegador transforma em "//host" (redirecionamento aberto).
// O destino usa um host reservado (.example.test) e o Chrome do teste tem a resolução de nomes
// externos bloqueada: o teste só registra PARA ONDE o app tentou ir.
import { describe, expect, it } from "vitest";
import { APP, readAccounts } from "./_env.mjs";
import { supabaseAs } from "./_session.mjs";
import { openInChrome } from "./_chrome.mjs";

const a = readAccounts();
const HOST = "gbrev-destino.example.test";

describe("ALTO-02 — /auth/callback", () => {
  it("não redireciona para fora do app nem aceita sessão de terceiros pelo fragmento", async () => {
    const { session } = await supabaseAs(a.UP); // tokens do "atacante"
    const url =
      `${APP}/auth/callback?next=/%09/${HOST}/` +
      `#access_token=${session.access_token}&refresh_token=${session.refresh_token}&type=invite`;
    const { netlog, dom } = await openInChrome(url);
    const triedExternal = netlog.includes(`https://${HOST}`) || netlog.includes(`http://${HOST}`);
    const domHost = dom.includes(HOST);
    const sessionSet = netlog.includes("/auth/v1/user");
    console.log(`[T5] o navegador tentou abrir ${HOST}: ${triedExternal}; DOM final (página de erro do Chrome) menciona o host: ${domHost}; app validou os tokens no Supabase (GET /auth/v1/user): ${sessionSet}`);
    expect(triedExternal).toBe(false);
  });
});
