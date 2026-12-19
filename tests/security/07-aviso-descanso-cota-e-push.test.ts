// MÉDIO-02: a cota de avisos de descanso (5 pendentes) é zerada cancelando o aviso, mas cada
// pedido deixa uma função do servidor esperando até 240 s.
// BAIXO-03: o endereço de push aceita qualquer https://, inclusive rede local, e o servidor
// faz a conexão (coletor em 127.0.0.1, nenhum host externo).
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import net from "node:net";
import { createECDH, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { APP, readAccounts, SUPABASE_URL, SERVICE_KEY } from "./_env.mjs";
import { appLogin, actionIds, callAction, actionResult } from "./_session.mjs";

const a = readAccounts();
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const PORT = 47123;
const ENDPOINT = `https://127.0.0.1:${PORT}/gbrev-push-coletor`;
let cookie = "";
let server: net.Server;
const hits: string[] = [];

function api(method: string, body?: unknown, id?: string) {
  return fetch(`${APP}/api/rest-alarm${id ? `?id=${id}` : ""}`, {
    method,
    headers: { "Content-Type": "application/json", Origin: APP, Cookie: cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
}

describe("Avisos de descanso e push", () => {
  beforeAll(async () => {
    server = net.createServer((sock) => {
      hits.push(new Date().toISOString());
      sock.destroy();
    });
    await new Promise<void>((r) => server.listen(PORT, "127.0.0.1", r));
    cookie = await appLogin(a.UP);
    const page = "/meu-plano/treino";
    const ids = await actionIds(cookie, page);
    const p256dh = createECDH("prime256v1").generateKeys().toString("base64url");
    const auth = randomBytes(16).toString("base64url");
    const saved = actionResult((await callAction(cookie, page, ids.savePushSubscription, [{ endpoint: ENDPOINT, p256dh, auth }])).text);
    console.log(`[T9] savePushSubscription com endpoint em 127.0.0.1: ${JSON.stringify(saved)}`);
  });

  afterAll(async () => {
    await admin.from("rest_alarms").update({ status: "cancelled" }).eq("user_id", a.UP.id).eq("status", "pending");
    await admin.from("push_subscriptions").delete().eq("user_id", a.UP.id);
    const { count } = await admin.from("rest_alarms").select("id", { count: "exact", head: true }).eq("user_id", a.UP.id).eq("status", "pending");
    console.log(`[T7] limpeza: avisos pendentes restantes=${count}`);
    server.close();
  });

  // Teto de 60 avisos criados por hora (MAX_ALARMS_PER_HOUR): o 61º ciclo tem de ser recusado.
  // Desde a correção, cada aviso cancelado encerra a espera em até 10 s, então o volume é seguro.
  it("MÉDIO-02: 61 ciclos agendar+cancelar não podem passar todos (cota por hora deve barrar)", async () => {
    let scheduled = 0;
    let refused = 0;
    for (let i = 0; i < 61; i++) {
      const res = await api("POST", { seconds: 240, label: "gbrev" });
      const body = await res.json();
      if (body.scheduled) {
        scheduled += 1;
        await api("DELETE", undefined, body.id);
      } else refused += 1;
      await new Promise((r) => setTimeout(r, 200));
    }
    const { count } = await admin.from("rest_alarms").select("id", { count: "exact", head: true }).eq("user_id", a.UP.id).eq("status", "cancelled");
    console.log(`[T7] ciclos agendados=${scheduled} recusados=${refused}; avisos cancelados no banco=${count} (cada um com função esperando até 240 s)`);
    expect(refused).toBeGreaterThan(0);
  });

  it("BAIXO-03: o servidor não pode conectar num endereço de push em rede local", async () => {
    const res = await api("POST", { seconds: 5, label: "gbrev" });
    const body = await res.json();
    await new Promise((r) => setTimeout(r, 15_000));
    console.log(`[T9] aviso de 5 s: ${JSON.stringify(body)}; conexões recebidas pelo coletor local=${hits.length}`);
    expect(hits.length).toBe(0);
  });
});
