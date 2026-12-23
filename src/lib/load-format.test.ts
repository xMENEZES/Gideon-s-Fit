import { describe, expect, it } from "vitest";
import { formatKg, loadText } from "@/lib/load-format";
import { describeWorkoutSet } from "@/lib/status";

describe("formatKg", () => {
  it("usa vírgula decimal e não mostra zeros sobrando", () => {
    expect(formatKg(22.5)).toBe("22,5");
    expect(formatKg(30)).toBe("30");
    expect(formatKg(12.25)).toBe("12,25");
  });
});

describe("loadText", () => {
  it("número com vírgula quando o texto é igual ao número ou não existe", () => {
    expect(loadText({ weight_kg: 18.5 })).toBe("18,5");
    expect(loadText({ weight_kg: 18.5, weight_text: "18.5" })).toBe("18,5");
    expect(loadText({ weight_kg: 18.5, weight_text: null })).toBe("18,5");
  });

  it("conjugado: mantém o texto digitado, trocando o ponto decimal por vírgula", () => {
    expect(loadText({ weight_kg: 10, weight_text: "10 + 12.5" })).toBe("10 + 12,5");
    expect(loadText({ weight_kg: 22.5, weight_text: "22,5" })).toBe("22,5");
  });
});

describe("describeWorkoutSet com carga decimal", () => {
  it("mostra a carga com vírgula no Status", () => {
    const entry = {
      day: "Treino A",
      exercise: "Supino",
      weight_kg: 22.5,
      reps_done: 10,
      sets_done: 3,
      duration_minutes: null,
      distance_km: null,
    };
    expect(describeWorkoutSet(entry as Parameters<typeof describeWorkoutSet>[0])).toBe("3 séries · 22,5 kg x 10");
  });
});
