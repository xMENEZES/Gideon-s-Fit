// Destino interno seguro para o parâmetro ?next= (usado depois do login). Só aceita caminhos que,
// interpretados como o navegador interpreta, continuam no próprio site. Checar só o começo do texto
// não basta: o navegador remove TAB e quebra de linha, então "/\t/site.com" vira "//site.com" e sai
// do site (ALTO-02 da revisão de 18/12/2026). Devolve caminho + busca, ou null.
export function safeNextPath(next: string | null | undefined, origin: string): string | null {
  if (!next || !next.startsWith("/")) return null;
  let base: URL;
  let url: URL;
  try {
    base = new URL(origin);
    url = new URL(next, base);
  } catch {
    return null;
  }
  if (url.origin !== base.origin) return null;
  // Caminho já normalizado pelo parser; nunca devolve algo que comece com "//".
  if (url.pathname.startsWith("//")) return null;
  return url.pathname + url.search;
}
