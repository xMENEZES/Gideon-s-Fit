import { APP } from "./_env.mjs";

// Pedido RSC (o mesmo que o navegador faz em navegação/prefetch), seguindo o redirecionamento de
// "cache busting" (?_rsc=) que o Next devolve quando falta o parâmetro.
export async function rscFetch(cookie, path, extraHeaders = {}) {
  const headers = { Cookie: cookie, RSC: "1", ...extraHeaders };
  let res = await fetch(APP + path, { headers, redirect: "manual" });
  const loc = res.headers.get("location");
  if (res.status === 307 && loc?.includes("_rsc")) res = await fetch(new URL(loc, APP), { headers, redirect: "manual" });
  return { status: res.status, body: await res.text() };
}
