import type { CookieOptionsWithName } from "@supabase/ssr";

// Opções dos cookies da sessão do Supabase, somadas às padrão da biblioteca (path "/", SameSite=Lax,
// validade de 400 dias). Em produção o cookie só trafega por HTTPS. Não dá para marcar como httpOnly:
// o login (e-mail, Google, redefinir senha) acontece no navegador, que precisa ler a sessão.
// Veja docs/dev/sessao.md.
export const SESSION_COOKIE_OPTIONS: CookieOptionsWithName = {
  secure: process.env.NODE_ENV === "production",
};
