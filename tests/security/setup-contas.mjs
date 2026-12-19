// Cria as contas descartáveis dos testes de segurança no Supabase de HOMOLOGAÇÃO e grava as
// credenciais em tests/security/.contas-teste.local.json (ignorado pelo git).
// Uso: node tests/security/setup-contas.mjs        (cria)
//      node tests/security/setup-contas.mjs limpar (apaga tudo o que foi criado)
import fs from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { ACCOUNTS_FILE, ANON_KEY, SERVICE_KEY, SUPABASE_URL } from "./_env.mjs";

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const PREFIX = "gbrev-";
const DOMAIN = "example.test";
const today = new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10); // dia de Brasília
const in30 = new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);

function password() {
  return `Gb!${randomBytes(18).toString("base64url")}9a`;
}

async function must(promise, label) {
  const { data, error } = await promise;
  if (error) throw new Error(`${label}: ${error.message}`);
  return data;
}

async function createUser(key, role) {
  const email = `${PREFIX}${key.toLowerCase()}@${DOMAIN}`;
  const pass = password();
  const data = await must(
    admin.auth.admin.createUser({
      email,
      password: pass,
      email_confirm: true,
      user_metadata: { full_name: `GB Teste ${key}`, role: role === "trainer" ? "trainer" : undefined },
    }),
    `createUser ${key}`
  );
  const id = data.user.id;
  await must(
    admin.from("profiles").update({ role, onboarded: true, modules_chosen: true }).eq("id", id),
    `profile ${key}`
  );
  return { key, id, email, password: pass, role };
}

async function seedPlan(studentRowId, createdBy) {
  const wp = await must(
    admin.from("protocols").insert({ student_id: studentRowId, type: "workout", start_date: today, end_date: in30, is_active: true, created_by: createdBy }).select("id").single(),
    "protocolo treino"
  );
  const day = await must(admin.from("workout_days").insert({ protocol_id: wp.id, name: "Treino A" }).select("id").single(), "dia");
  const ex = await must(
    admin.from("exercises").insert({ workout_day_id: day.id, name: "Supino teste", kind: "strength", sets: 3, reps: "10" }).select("id").single(),
    "exercicio"
  );
  const dp = await must(
    admin.from("protocols").insert({ student_id: studentRowId, type: "diet", start_date: today, end_date: in30, is_active: true, created_by: createdBy }).select("id").single(),
    "protocolo dieta"
  );
  const meal = await must(admin.from("meals").insert({ protocol_id: dp.id, name: "Cafe teste" }).select("id").single(), "refeicao");
  const opt = await must(admin.from("meal_options").insert({ meal_id: meal.id, label: "Opcao 1" }).select("id").single(), "opcao");
  await must(admin.from("meal_items").insert({ meal_option_id: opt.id, food_name: "Ovo", quantity: 2, unit: "un" }), "item");
  return { workoutProtocolId: wp.id, workoutDayId: day.id, exerciseId: ex.id, dietProtocolId: dp.id, mealId: meal.id };
}

async function create() {
  if (fs.existsSync(ACCOUNTS_FILE)) throw new Error("Já existe um arquivo de contas: rode 'limpar' antes.");
  const TA = await createUser("TA", "trainer");
  const TB = await createUser("TB", "trainer");
  const SA = await createUser("SA", "student");
  const SB = await createUser("SB", "student");
  const UP = await createUser("UP", "standard");
  const ADM = await createUser("ADM", "admin");

  const saRow = await must(admin.from("students").insert({ trainer_id: TA.id, profile_id: SA.id, email: SA.email, has_workout: true, has_diet: true }).select("id").single(), "vinculo SA");
  const sbRow = await must(admin.from("students").insert({ trainer_id: TB.id, profile_id: SB.id, email: SB.email, has_workout: true, has_diet: true }).select("id").single(), "vinculo SB");
  const tbSolo = await must(admin.from("students").insert({ trainer_id: TB.id, profile_id: TB.id, email: TB.email, has_workout: true, has_diet: false }).select("id").single(), "solo TB");
  const upSolo = await must(admin.from("students").insert({ trainer_id: UP.id, profile_id: UP.id, email: UP.email, has_workout: true, has_diet: true }).select("id").single(), "solo UP");

  SA.studentRowId = saRow.id;
  SA.plan = await seedPlan(saRow.id, TA.id);
  SB.studentRowId = sbRow.id;
  SB.plan = await seedPlan(sbRow.id, TB.id);
  TB.soloRowId = tbSolo.id;
  UP.soloRowId = upSolo.id;

  // Sessão "antiga" de UP para o teste 02 (que só vale 15 min depois deste login).
  const anon = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const login = await anon.auth.signInWithPassword({ email: UP.email, password: UP.password, options: { captchaToken: "XXXX.DUMMY.TOKEN.XXXX" } });
  if (login.error) throw new Error("login UP: " + login.error.message);
  UP.oldSession = { access_token: login.data.session.access_token, refresh_token: login.data.session.refresh_token, at: Date.now() };
  // Sessão "antiga" de SB para o teste 13 (exclusão exige login recente; vale 15 a 60 min depois).
  const loginSB = await anon.auth.signInWithPassword({ email: SB.email, password: SB.password, options: { captchaToken: "XXXX.DUMMY.TOKEN.XXXX" } });
  if (loginSB.error) throw new Error("login SB: " + loginSB.error.message);
  SB.oldSession = { session: loginSB.data.session, at: Date.now() };

  const accounts = { createdAt: new Date().toISOString(), TA, TB, SA, SB, UP, ADM };
  fs.writeFileSync(ACCOUNTS_FILE, JSON.stringify(accounts, null, 2));
  console.log("Contas criadas:", Object.keys(accounts).filter((k) => k !== "createdAt").join(", "));
}

async function clean() {
  // Apaga por prefixo de e-mail (pega também contas de execuções anteriores que tenham falhado).
  let page = 1;
  const victims = [];
  for (;;) {
    const data = await must(admin.auth.admin.listUsers({ page, perPage: 200 }), "listUsers");
    for (const u of data.users) if (u.email?.startsWith(PREFIX) && u.email.endsWith(`@${DOMAIN}`)) victims.push(u);
    if (data.users.length < 200) break;
    page += 1;
  }
  for (const u of victims) {
    await admin.from("push_subscriptions").delete().eq("user_id", u.id);
    await admin.from("rest_alarms").delete().eq("user_id", u.id);
    // vinculos primeiro (protocolos e registros saem em cascata)
    await admin.from("students").delete().eq("profile_id", u.id);
    await admin.from("students").delete().eq("trainer_id", u.id);
    const { error } = await admin.auth.admin.deleteUser(u.id);
    console.log(`apagada ${u.email.split("@")[0]}: ${error ? "ERRO " + error.message : "ok"}`);
  }
  const ids = victims.map((u) => u.id);
  if (ids.length) {
    const left = await must(admin.from("profiles").select("id", { count: "exact" }).in("id", ids), "conferir profiles");
    console.log("perfis restantes:", left.length);
  }
  if (fs.existsSync(ACCOUNTS_FILE)) fs.unlinkSync(ACCOUNTS_FILE);
  console.log("contas de teste encontradas:", victims.length);
}

(process.argv[2] === "limpar" ? clean() : create()).catch((e) => {
  console.error(e.message);
  process.exit(1);
});
