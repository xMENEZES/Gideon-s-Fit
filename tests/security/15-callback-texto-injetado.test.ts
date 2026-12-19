// BAIXO-07: /auth/callback mostra na tela o texto do parâmetro error_description.
import { describe, expect, it } from "vitest";
import { APP } from "./_env.mjs";
import { openInChrome } from "./_chrome.mjs";

const TEXT = "GBREV Sua conta foi suspensa ligue para 0800";

describe("BAIXO-07 — texto arbitrário na tela de callback", () => {
  it("não exibe texto vindo da URL", async () => {
    const { dom: raw } = await openInChrome(`${APP}/auth/callback?error_description=${encodeURIComponent(TEXT)}`);
    // O Next guarda a URL da página nos próprios scripts (dados do roteador): isso não aparece na
    // tela. Confere só o conteúdo fora de <script>.
    const dom = raw.replace(/<script\b[\s\S]*?<\/script>/gi, "");
    console.log(`[T15] texto injetado aparece na página: ${dom.includes(TEXT)}`);
    expect(dom.includes(TEXT)).toBe(false);
  });
});
