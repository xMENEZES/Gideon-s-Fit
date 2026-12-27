import { describe, expect, it } from "vitest";
import { cardioSummary, repeatCardio, repeatStrength, strengthPrefill, strengthSummary } from "@/lib/log-summary";

const log = { weight_kg: 22.5, weight_text: null, reps_done: 12, reps_text: null, sets_done: 3, equipment: "halter" };

describe("strengthSummary", () => {
  it("séries × repetições · carga com vírgula · equipamento", () => {
    expect(strengthSummary(log)).toBe("3 × 12 · 22,5 kg · Halter");
  });
  it("sem repetições ou sem séries", () => {
    expect(strengthSummary({ ...log, reps_done: null, equipment: null })).toBe("3 séries · 22,5 kg");
    expect(strengthSummary({ ...log, sets_done: null, equipment: null })).toBe("22,5 kg x 12");
  });
  it("conjugado mantém o texto digitado", () => {
    expect(strengthSummary({ ...log, weight_kg: 10, weight_text: "10 + 12.5", reps_text: "12 + 10", equipment: null })).toBe(
      "3 × 12 + 10 · 10 + 12,5 kg"
    );
  });
});

describe("prefill e Igual à última", () => {
  it("preenche o formulário com vírgula decimal", () => {
    expect(strengthPrefill(log)).toEqual({ weightKg: "22,5", repsDone: "12", setsDone: "3", equipment: "halter" });
  });
  it("repete o mesmo registro", () => {
    expect(repeatStrength(log)).toEqual({ weightKg: "22,5", repsDone: "12", setsDone: 3, equipment: "halter" });
    expect(repeatStrength({ ...log, reps_done: null, sets_done: null, equipment: "x" })).toEqual({
      weightKg: "22,5",
      repsDone: undefined,
      setsDone: undefined,
      equipment: undefined,
    });
  });
  it("cardio: minutos e km", () => {
    expect(repeatCardio({ duration_minutes: 30, distance_km: null })).toEqual({ durationMinutes: 30, distanceKm: undefined });
    expect(cardioSummary({ duration_minutes: 30, distance_km: 5 })).toContain("30 min");
  });
});
