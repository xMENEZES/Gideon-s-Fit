// CRÍTICO-01: páginas de /admin leem com service_role e só o layout confere o papel.
// Um pedido RSC comum (cabeçalho RSC: 1) de QUALQUER conta logada recebe o payload da página
// (nomes e e-mails de profissionais e alunos), junto com o redirect do layout.
import { describe, expect, it, beforeAll } from "vitest";
import { readAccounts } from "./_env.mjs";
import { appLogin } from "./_session.mjs";
import { rscFetch } from "./_rsc.mjs";

const a = readAccounts();

describe("CRÍTICO-01 — /admin não pode vazar dados para quem não é administrador", () => {
  const cookies: Record<string, string> = {};
  beforeAll(async () => {
    for (const who of ["UP", "SA", "TB"]) cookies[who] = await appLogin(a[who]);
  });

  for (const who of ["UP", "SA", "TB"]) {
    it(`${who}: payload RSC de /admin sem e-mails de profissionais`, async () => {
      const res = await rscFetch(cookies[who], "/admin");
      console.log(`[T1] ${who} /admin -> HTTP ${res.status}; contém e-mail de TA: ${res.body.includes(a.TA.email)}`);
      expect(res.body.includes(a.TA.email)).toBe(false);
      expect(res.body.includes(a.TB.email)).toBe(false);
    });

    it(`${who}: payload RSC de /admin/profissionais/<TA> sem dados dos alunos`, async () => {
      const res = await rscFetch(cookies[who], `/admin/profissionais/${a.TA.id}`);
      console.log(`[T1] ${who} /admin/profissionais/<TA> -> HTTP ${res.status}; contém e-mail de SA: ${res.body.includes(a.SA.email)}`);
      expect(res.body.includes(a.SA.email)).toBe(false);
      expect(res.body.includes("GB Teste SA")).toBe(false);
    });
  }
});
