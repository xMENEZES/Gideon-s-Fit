import { describe, expect, it } from "vitest";
import { OWN_PLAN_LABEL, toStudentOptions, type StudentOptionRow } from "./student-options";

const TRAINER = "trainer-1";
const row = (over: Partial<StudentOptionRow>): StudentOptionRow => ({
  id: "s",
  nickname: null,
  profile_id: "p",
  has_workout: true,
  has_diet: true,
  profiles: { full_name: "Fulano" },
  ...over,
});

const ana = row({ id: "s-ana", profile_id: "p-ana", profiles: { full_name: "Ana" } });
const bia = row({ id: "s-bia", profile_id: "p-bia", nickname: "Bia da manhã", profiles: { full_name: "Beatriz" } });

describe("opções de aplicar modelo", () => {
  it("sem plano próprio: só os alunos, com o apelido quando houver", () => {
    expect(toStudentOptions([ana, bia], TRAINER, "workout")).toEqual([
      { id: "s-ana", name: "Ana" },
      { id: "s-bia", name: "Bia da manhã" },
    ]);
  });

  it("plano próprio aparece primeiro, como 'Meu plano', e nunca com o nome do profissional", () => {
    const own = row({ id: "s-own", profile_id: TRAINER, profiles: { full_name: "Profissional" } });
    expect(toStudentOptions([ana, own, bia], TRAINER, "diet")).toEqual([
      { id: "s-own", name: OWN_PLAN_LABEL },
      { id: "s-ana", name: "Ana" },
      { id: "s-bia", name: "Bia da manhã" },
    ]);
  });

  it("plano próprio só aparece quando o profissional usa aquela tela", () => {
    const onlyDiet = row({ id: "s-own", profile_id: TRAINER, has_workout: false, has_diet: true });
    expect(toStudentOptions([onlyDiet, ana], TRAINER, "workout").map((o) => o.id)).toEqual(["s-ana"]);
    expect(toStudentOptions([onlyDiet, ana], TRAINER, "diet").map((o) => o.id)).toEqual(["s-own", "s-ana"]);
  });

  it("aluno sem nome cai em 'Aluno'", () => {
    expect(toStudentOptions([row({ id: "x", profiles: null })], TRAINER, "workout")).toEqual([{ id: "x", name: "Aluno" }]);
  });
});
