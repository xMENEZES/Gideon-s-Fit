import { describe, expect, it } from "vitest";
import { loadPairs, maxWeight, pairsText, rowsError, rowsFromLog, rowsToInput } from "@/lib/load-rows";

describe("rowsFromLog", () => {
  it("um peso = uma linha; sem registro = uma linha vazia", () => {
    expect(rowsFromLog({ weight_kg: 22.5, reps_done: 12 })).toEqual([{ weight: "22,5", reps: "12" }]);
    expect(rowsFromLog(null)).toEqual([{ weight: "", reps: "" }]);
  });
  it("mais de um peso vira uma linha por peso, com as repetições de cada um", () => {
    expect(rowsFromLog({ weight_kg: 20, weight_text: "20 + 25.5", reps_done: 12, reps_text: "12 + 10" })).toEqual([
      { weight: "20", reps: "12" },
      { weight: "25,5", reps: "10" },
    ]);
  });
  it("registro antigo com contagens diferentes: repetições que faltam ficam em branco", () => {
    expect(rowsFromLog({ weight_kg: 10, weight_text: "10 + 15", reps_done: 12 })).toEqual([
      { weight: "10", reps: "12" },
      { weight: "15", reps: "" },
    ]);
  });
});

describe("rowsError", () => {
  it("aceita um peso com ou sem repetições", () => {
    expect(rowsError([{ weight: "22,5", reps: "12" }])).toBeNull();
    expect(rowsError([{ weight: "20", reps: "" }])).toBeNull();
  });
  it("exige peso em toda linha e repetições em todas ou em nenhuma", () => {
    expect(rowsError([{ weight: "", reps: "12" }])).toBe("Informe a carga.");
    expect(rowsError([{ weight: "20", reps: "12" }, { weight: "", reps: "10" }])).toBe("Informe a carga de cada linha.");
    expect(rowsError([{ weight: "20", reps: "12" }, { weight: "25", reps: "" }])).toMatch(/repetições de cada peso/);
    expect(rowsError([{ weight: "20", reps: "" }, { weight: "25", reps: "" }])).toBeNull();
  });
  it("recusa texto e o + dentro de uma linha", () => {
    expect(rowsError([{ weight: "abc", reps: "" }])).toMatch(/só números/);
    expect(rowsError([{ weight: "10 + 15", reps: "" }])).toMatch(/só números/);
    expect(rowsError([{ weight: "10", reps: "1,5" }])).toMatch(/inteiros/);
  });
});

describe("rowsToInput", () => {
  it("junta no formato de sempre", () => {
    expect(rowsToInput([{ weight: "20", reps: "12" }, { weight: "25,5", reps: "10" }])).toEqual({
      weightKg: "20 + 25,5",
      repsDone: "12 + 10",
    });
    expect(rowsToInput([{ weight: "20", reps: "" }])).toEqual({ weightKg: "20", repsDone: undefined });
  });
});

describe("pares e maior peso", () => {
  it("pares só quando há mais de um peso e as mesmas contagens", () => {
    const pairs = loadPairs({ weight_kg: 20, weight_text: "20 + 25.5", reps_text: "12 + 10" });
    expect(pairs && pairsText(pairs)).toBe("20×12 · 25,5×10 kg");
    expect(loadPairs({ weight_kg: 20, reps_done: 12 })).toBeNull();
    expect(loadPairs({ weight_kg: 10, weight_text: "10 + 15", reps_done: 12 })).toBeNull();
  });
  it("maior peso do registro", () => {
    expect(maxWeight({ weight_kg: 20, weight_text: "20 + 25.5" })).toBe(25.5);
    expect(maxWeight({ weight_kg: 22.5 })).toBe(22.5);
  });
});
