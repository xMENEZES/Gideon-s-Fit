import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SERVICE_KEY } from "./_env.mjs";
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const p = await admin.from("profiles").select("id", { count: "exact", head: true }).like("email", "gbrev-%");
const s = await admin.from("students").select("id", { count: "exact", head: true }).like("email", "gbrev-%");
const push = await admin.from("push_subscriptions").select("id", { count: "exact", head: true }).like("endpoint", "%gbrev%");
let users = 0; for (let page = 1; ; page++) { const { data } = await admin.auth.admin.listUsers({ page, perPage: 200 }); users += data.users.filter(u => u.email?.startsWith("gbrev-")).length; if (data.users.length < 200) break; }
console.log(`usuarios gbrev=${users} perfis=${p.count} vinculos=${s.count} push=${push.count}`);
