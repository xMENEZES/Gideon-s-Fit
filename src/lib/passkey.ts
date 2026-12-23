// Chave de acesso (passkey): regras puras usadas na tela de login e no cartão "Chaves de acesso"
// (Configurações > Conta e segurança). Veja docs/dev/chave-de-acesso.md.
import { RECENT_LOGIN_MINUTES, isRecentLogin } from "@/lib/session-policy";
import { CAPTCHA_FAILED_MESSAGE } from "@/lib/login-throttle";

// Criar uma chave exige ter entrado há pouco. ATENÇÃO: a regra é conferida só no navegador, porque o
// cadastro da chave vai direto do navegador ao Supabase. A defesa que vale no servidor é remover
// todas as chaves quando a pessoa sai de todos os aparelhos ou troca a senha
// (src/lib/auth/passkeys-server.ts).
export const PASSKEY_RECENT_LOGIN_MINUTES = RECENT_LOGIN_MINUTES;
export { isRecentLogin };

// O navegador sabe usar chave de acesso? (só no navegador; no servidor, false)
export function passkeySupported(): boolean {
  return typeof window !== "undefined" && typeof window.PublicKeyCredential === "function";
}

// Nome mostrado na lista de chaves: sistema e navegador onde ela foi criada (ex.: "Android · Chrome").
export function deviceLabel(userAgent: string): string {
  const ua = userAgent;
  const system = /Android/i.test(ua)
    ? "Android"
    : /iPhone/i.test(ua)
      ? "iPhone"
      : /iPad/i.test(ua)
        ? "iPad"
        : /CrOS/i.test(ua)
          ? "Chromebook"
          : /Windows/i.test(ua)
            ? "Windows"
            : /Macintosh|Mac OS X/i.test(ua)
              ? "Mac"
              : /Linux/i.test(ua)
                ? "Linux"
                : null;
  const browser = /SamsungBrowser/i.test(ua)
    ? "Samsung Internet"
    : /Edg\//i.test(ua)
      ? "Edge"
      : /OPR\//i.test(ua)
        ? "Opera"
        : /Firefox|FxiOS/i.test(ua)
          ? "Firefox"
          : /Chrome|CriOS/i.test(ua)
            ? "Chrome"
            : /Safari/i.test(ua)
              ? "Safari"
              : null;
  return [system, browser].filter(Boolean).join(" · ") || "Aparelho";
}

// O Supabase dá "Passkey" quando não reconhece o gerenciador de senhas; aí o app usa o nome do aparelho.
export function isGenericPasskeyName(name: string | null | undefined): boolean {
  return !name || name.trim() === "" || name.trim().toLowerCase() === "passkey";
}

type ErrorLike = { name?: unknown; code?: unknown } | null | undefined;

// Frase para o erro do Supabase ou do navegador. null = a pessoa cancelou (não mostra nada).
export function passkeyErrorMessage(error: ErrorLike): string | null {
  const name = typeof error?.name === "string" ? error.name : "";
  const code = typeof error?.code === "string" ? error.code : "";
  if (name === "NotAllowedError" || name === "AbortError" || code === "ERROR_CEREMONY_ABORTED") return null;
  switch (code) {
    case "captcha_failed":
      return CAPTCHA_FAILED_MESSAGE;
    case "webauthn_credential_not_found":
      return "Esta chave de acesso não está mais cadastrada. Entre com e-mail ou Google.";
    case "webauthn_challenge_expired":
    case "webauthn_challenge_not_found":
      return "O tempo para usar a chave acabou. Tente de novo.";
    case "webauthn_credential_exists":
    case "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED":
      return "Este aparelho já tem uma chave de acesso da sua conta.";
    case "too_many_passkeys":
      return "Você chegou ao limite de chaves de acesso. Exclua uma para criar outra.";
    case "passkey_disabled":
      return "Entrar com chave de acesso não está disponível agora.";
    case "over_request_rate_limit":
      return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
    default:
      return "Não foi possível usar a chave de acesso. Tente de novo.";
  }
}
