// Apaga as linhas do contador de login geradas pelos testes (e-mails gbrev-*, IP "desconhecido" do localhost).
import { createHmac } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SERVICE_KEY } from "./_env.mjs";
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const h = (v) => createHmac("sha256", SERVICE_KEY).update(v).digest("hex");
const keys = [];
for (const k of ["ta", "tb", "sa", "sb", "up", "adm"]) {
  const e = h(`email:gbrev-${k}@example.test`);
  for (const ip of ["desconhecido", ...Array.from({ length: 11 }, (_, i) => `198.51.100.${10 + i}`)]) {
    const i = h(`ip:${ip}`);
    keys.push(`ei:${h(`${e}|${i}`)}`);
  }
  keys.push(`em:${e}`);
}
const { error } = await admin.rpc("login_throttle_clear", { p_keys: keys });
console.log("contadores de login dos testes:", error ? "erro " + error.code : "limpos");
