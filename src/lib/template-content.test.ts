import { describe, expect, it } from "vitest";
import { contentTable, emptySourceMessage, sourceHasContent, type CountRows } from "@/lib/template-content";

function fakeClient(result: { count: number | null; error: unknown }) {
  const calls: { table?: string; protocolId?: string } = {};
  const client: CountRows = (table, protocolId) => {
    calls.table = table;
    calls.protocolId = protocolId;
    return Promise.resolve(result);
  };
  return { client, calls };
}

describe("contentTable", () => {
  it("treino confere os dias; dieta confere as refeições", () => {
    expect(contentTable("workout")).toBe("workout_days");
    expect(contentTable("diet")).toBe("meals");
  });
});

describe("emptySourceMessage", () => {
  it("fala de dias no treino e de refeições na dieta", () => {
    expect(emptySourceMessage("workout")).toBe(
      "Este modelo ainda não tem dias de treino. Adicione pelo menos um dia antes de atribuir."
    );
    expect(emptySourceMessage("diet")).toBe(
      "Este modelo ainda não tem refeições. Adicione pelo menos uma refeição antes de atribuir."
    );
  });
  it("copiando de outro aluno, fala do protocolo dele", () => {
    expect(emptySourceMessage("workout", "student")).toBe("O protocolo desse aluno ainda não tem dias de treino.");
    expect(emptySourceMessage("diet", "student")).toBe("O protocolo desse aluno ainda não tem refeições.");
  });
});

describe("sourceHasContent", () => {
  it("com pelo menos um dia, tem conteúdo", async () => {
    const { client, calls } = fakeClient({ count: 2, error: null });
    await expect(sourceHasContent(client, "p1", "workout")).resolves.toBe(true);
    expect(calls).toEqual({ table: "workout_days", protocolId: "p1" });
  });
  it("sem nenhuma refeição, está vazio", async () => {
    const { client, calls } = fakeClient({ count: 0, error: null });
    await expect(sourceHasContent(client, "p2", "diet")).resolves.toBe(false);
    expect(calls.table).toBe("meals");
  });
  it("contagem nula conta como vazio", async () => {
    const { client } = fakeClient({ count: null, error: null });
    await expect(sourceHasContent(client, "p3", "workout")).resolves.toBe(false);
  });
  it("erro na consulta devolve null (não dá para afirmar)", async () => {
    const { client } = fakeClient({ count: null, error: { message: "falhou" } });
    await expect(sourceHasContent(client, "p4", "workout")).resolves.toBeNull();
  });
});
