// BAIXO-06: regras de negócio que só o app aplica. Pelo PostgREST, com o próprio token, o aluno
// marca refeição 5 dias atrás (o app permite 3), antes do início do protocolo e em protocolo
// inativo, e isso entra no resultado do dia (daily_scores), que alimenta sequências, selos e ranking.
import { describe, expect, it, beforeAll, afterAll } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readAccounts, SUPABASE_URL, SERVICE_KEY } from "./_env.mjs";
import { supabaseAs } from "./_session.mjs";

const a = readAccounts();
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
const utc = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
let sa: SupabaseClient;

describe("BAIXO-06 — o banco deve impor as mesmas regras do app", () => {
  beforeAll(async () => {
    sa = (await supabaseAs(a.SA)).client;
  });
  afterAll(async () => {
    await admin.from("meal_logs").delete().eq("meal_id", a.SA.plan.mealId);
    await admin.from("protocols").update({ is_active: true }).eq("id", a.SA.plan.dietProtocolId);
  });

  it("refeição marcada 5 dias atrás (e antes do início do protocolo) é recusada", async () => {
    const date = utc(-5);
    const ins = await sa.from("meal_logs").insert({ meal_id: a.SA.plan.mealId, log_date: date, done: true, created_by: a.SA.id }).select("id");
    const score = await sa.from("daily_scores").select("diet_done").eq("student_id", a.SA.studentRowId).eq("score_date", date);
    console.log(`[T8] registro em hoje-5 (${date}): ${ins.error ? "recusado " + ins.error.code : "aceito"}; daily_scores.diet_done=${score.data?.[0]?.diet_done}`);
    expect(ins.error).not.toBeNull();
  });

  it("refeição de protocolo inativo é recusada", async () => {
    await admin.from("protocols").update({ is_active: false }).eq("id", a.SA.plan.dietProtocolId);
    const ins = await sa.from("meal_logs").insert({ meal_id: a.SA.plan.mealId, log_date: utc(0), done: true, created_by: a.SA.id }).select("id");
    console.log(`[T8] registro em protocolo inativo: ${ins.error ? "recusado " + ins.error.code : "aceito"}`);
    expect(ins.error).not.toBeNull();
  });
});
