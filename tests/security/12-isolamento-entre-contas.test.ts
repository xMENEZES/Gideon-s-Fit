// Verificação de base do isolamento multi-tenant (RLS + Server Actions) com contas reais.
// TB (outro profissional) e SA (aluno de TA) tentam ler/alterar o que não é deles.
// Os itens de RLS devem PASSAR (controle existente). O item de Server Action documenta a
// MELHORIA-02: a ação responde "sucesso" mesmo sem alterar nada.
import { describe, expect, it, beforeAll } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readAccounts } from "./_env.mjs";
import { appLogin, supabaseAs, actionIds, callAction, actionResult } from "./_session.mjs";

const a = readAccounts();
let tb: SupabaseClient;
let sa: SupabaseClient;

describe("Isolamento entre contas", () => {
  beforeAll(async () => {
    tb = (await supabaseAs(a.TB)).client;
    sa = (await supabaseAs(a.SA)).client;
    // dado de saúde de SA, para conferir que TB não lê
    await sa.from("body_data").upsert({ profile_id: a.SA.id, birth_date: "1990-01-01", height_cm: 175, weight_kg: 80 });
  });

  it("TB não lê protocolos, exercícios, vínculo nem dados de saúde de SA", async () => {
    const p = await tb.from("protocols").select("id").eq("student_id", a.SA.studentRowId);
    const e = await tb.from("exercises").select("id").eq("id", a.SA.plan.exerciseId);
    const s = await tb.from("students").select("id").eq("id", a.SA.studentRowId);
    const b = await tb.from("body_data").select("profile_id").eq("profile_id", a.SA.id);
    const m = await tb.from("meals").select("id").eq("id", a.SA.plan.mealId);
    console.log(`[T12] TB lê de SA: protocolos=${p.data?.length} exercicios=${e.data?.length} vinculo=${s.data?.length} saude=${b.data?.length} refeicoes=${m.data?.length}`);
    expect(p.data ?? []).toHaveLength(0);
    expect(e.data ?? []).toHaveLength(0);
    expect(s.data ?? []).toHaveLength(0);
    expect(b.data ?? []).toHaveLength(0);
    expect(m.data ?? []).toHaveLength(0);
  });

  it("TB não altera nem apaga nada de SA", async () => {
    const u = await tb.from("protocols").update({ notes: "gbrev" }).eq("id", a.SA.plan.workoutProtocolId).select("id");
    const d = await tb.from("exercises").delete().eq("id", a.SA.plan.exerciseId).select("id");
    const i = await tb.from("workout_days").insert({ protocol_id: a.SA.plan.workoutProtocolId, name: "gbrev" }).select("id");
    const st = await tb.from("students").update({ notes: "gbrev" }).eq("id", a.SA.studentRowId).select("id");
    console.log(`[T12] TB altera SA: update=${u.data?.length ?? "erro"} delete=${d.data?.length ?? "erro"} insert=${i.error ? "recusado" : i.data?.length} vinculo=${st.data?.length ?? "erro"}`);
    expect(u.data ?? []).toHaveLength(0);
    expect(d.data ?? []).toHaveLength(0);
    expect(i.error).not.toBeNull();
    expect(st.data ?? []).toHaveLength(0);
  });

  it("SA não se promove nem mexe em colunas protegidas", async () => {
    const r = await sa.from("profiles").update({ role: "admin" }).eq("id", a.SA.id).select("id");
    const o = await sa.from("students").update({ ranking_opt_in: true }).eq("id", a.SA.studentRowId).select("id");
    const other = await sa.from("students").select("id").eq("id", a.SB.studentRowId);
    console.log(`[T12] SA: role->admin ${r.error ? "recusado (" + r.error.code + ")" : r.data?.length}; ranking_opt_in ${o.error ? "recusado (" + o.error.code + ")" : o.data?.length}; le SB=${other.data?.length}`);
    expect(r.error).not.toBeNull();
    expect(o.error ?? (o.data?.length === 0 ? "nada" : null)).not.toBeNull();
    expect(other.data ?? []).toHaveLength(0);
  });

  // MELHORIA-02 (fora do escopo da correção): algumas ações respondem "sucesso" sem afetar nada quando o
  // id é de outra conta. Não vaza nem altera dados (o RLS segura), mas a resposta engana. it.fails até
  // que as ações confiram o número de linhas afetadas.
  it.fails("MELHORIA-02: Server Actions de TB com ids de SA são recusadas com erro (não 'sucesso')", async () => {
    const cookie = await appLogin(a.TB);
    const page = `/dashboard/alunos/${a.SB.studentRowId}/treino`;
    const ids = await actionIds(cookie, page);
    const settings = actionResult((await callAction(cookie, page, ids.updateStudentSettings, [a.SA.studentRowId, { nickname: "gbrev", hasWorkout: true, hasDiet: true }])).text);
    const start = actionResult((await callAction(cookie, page, ids.startFromSource, [a.SA.studentRowId, "workout", { kind: "student", id: a.SB.studentRowId }, "2027-01-31"])).text);
    const tpl = actionResult((await callAction(cookie, page, ids.saveAsTemplate, [a.SA.plan.workoutProtocolId, "gbrev modelo"])).text);
    const delDay = actionResult((await callAction(cookie, page, ids.deleteWorkoutDay, [a.SA.studentRowId, a.SA.plan.workoutDayId])).text);
    const still = await sa.from("workout_days").select("id").eq("id", a.SA.plan.workoutDayId);
    const nick = await sa.from("students").select("nickname").eq("id", a.SA.studentRowId).single();
    console.log(`[T12] acoes TB->SA: updateStudentSettings=${JSON.stringify(settings)} startFromSource=${JSON.stringify(start)} saveAsTemplate=${JSON.stringify(tpl)} deleteWorkoutDay=${JSON.stringify(delDay)}; dia de SA ainda existe=${still.data?.length === 1}; apelido alterado=${nick.data?.nickname === "gbrev"}`);
    // nada mudou de fato (RLS)
    expect(still.data).toHaveLength(1);
    expect(nick.data?.nickname).not.toBe("gbrev");
    expect(start?.error).toBeTruthy();
    expect(tpl?.error).toBeTruthy();
    // MELHORIA-02: hoje estas duas respondem { success: true }
    expect(settings?.error).toBeTruthy();
    expect(delDay?.error).toBeTruthy();
  });
});
