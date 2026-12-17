// Última forma de acesso usada neste aparelho (Google, e-mail ou chave de acesso), para o selo "Último acesso" na tela
// de login. Fica só no navegador (localStorage), não vai para o servidor e continua depois de sair da
// conta. Sem acesso ao armazenamento (navegação privada, bloqueio), simplesmente não há selo.
export type LoginMethod = "google" | "email" | "passkey";

export const LAST_LOGIN_KEY = "gf_ultimo_acesso";

export function parseLoginMethod(value: unknown): LoginMethod | null {
  return value === "google" || value === "email" || value === "passkey" ? value : null;
}

export function readLastLogin(): LoginMethod | null {
  try {
    return parseLoginMethod(window.localStorage.getItem(LAST_LOGIN_KEY));
  } catch {
    return null;
  }
}

export function saveLastLogin(method: LoginMethod) {
  try {
    window.localStorage.setItem(LAST_LOGIN_KEY, method);
  } catch {
    // Sem armazenamento: o login segue normalmente, só não haverá selo.
  }
}
