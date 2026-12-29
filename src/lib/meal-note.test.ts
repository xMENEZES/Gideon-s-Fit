import { describe, expect, it } from "vitest";
import { pendingNote } from "@/lib/meal-note";

describe("pendingNote", () => {
  it("texto novo é salvo, sem os espaços das pontas", () => {
    expect(pendingNote("  comi fora  ", null, null)).toBe("comi fora");
  });
  it("igual ao já salvo não salva de novo", () => {
    expect(pendingNote("comi fora", "comi fora", null)).toBeNull();
    expect(pendingNote("comi fora ", "comi fora", null)).toBeNull();
  });
  it("campo vazio sem anotação salva não grava nada", () => {
    expect(pendingNote("", null, null)).toBeNull();
    expect(pendingNote("   ", undefined, null)).toBeNull();
  });
  it("apagar uma anotação salva também é salvar", () => {
    expect(pendingNote("", "comi fora", null)).toBe("");
  });
  it("o mesmo texto já a caminho do servidor não é enviado duas vezes", () => {
    expect(pendingNote("comi fora", null, "comi fora")).toBeNull();
  });
  it("texto diferente do que está a caminho é enviado", () => {
    expect(pendingNote("comi fora de casa", null, "comi fora")).toBe("comi fora de casa");
  });
});
