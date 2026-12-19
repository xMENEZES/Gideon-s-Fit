// BAIXO-04: adminDeleteStudent aceita o id da linha "plano próprio" de um profissional e apaga a
// conta dele, pulando a trava "remova os alunos antes" de deleteTrainer; o aluno do time fica
// com papel 'student' e sem vínculo.
import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { readAccounts, SUPABASE_URL, SERVICE_KEY } from "./_env.mjs";
import { appLogin, actionIds, callAction, actionResult } from "./_session.mjs";

const a = readAccounts();
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

describe("BAIXO-04 — adminDeleteStudent só pode remover aluno de time", () => {
  it("recusa a linha de plano próprio de um profissional com aluno", async () => {
    const cookie = await appLogin(a.ADM);
    const page = `/admin/profissionais/${a.TB.id}`;
    const ids = await actionIds(cookie, page);
    const result = actionResult((await callAction(cookie, page, ids.adminDeleteStudent, [a.TB.soloRowId])).text);
    const tb = await admin.auth.admin.getUserById(a.TB.id);
    const sbProfile = await admin.from("profiles").select("role").eq("id", a.SB.id).maybeSingle();
    const sbLink = await admin.from("students").select("id").eq("profile_id", a.SB.id);
    console.log(`[T10] resposta=${JSON.stringify(result)}; conta TB existe=${!!tb.data?.user}; SB papel=${sbProfile.data?.role} vinculos=${sbLink.data?.length}`);
    expect(result?.error).toBeTruthy();
    expect(tb.data?.user).toBeTruthy();
  });
});
