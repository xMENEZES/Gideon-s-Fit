import { describe, expect, it } from "vitest";
import {
  buildMealHistoryStatus,
  buildWorkoutHistoryStatus,
  historyRange,
  type MealRow,
  type ProtocolPeriod,
  type WorkoutEntry,
} from "@/lib/status";

// Protocolo antigo de 01/12 a 31/12, encerrado em 20/12 quando entrou um novo; hoje é 23/12.
const TODAY = "2026-12-23";
const old: ProtocolPeriod = { id: "old", type: "workout", start_date: "2026-12-01", end_date: "2026-12-31", is_active: false };
const current: ProtocolPeriod = { id: "new", type: "workout", start_date: "2026-12-21", end_date: "2027-02-21", is_active: true };

function entry(date: string): WorkoutEntry {
  return {
    date,
    day: "Treino A",
    exercise: "Supino",
    weight_kg: 20,
    reps_done: 10,
    sets_done: 3,
    duration_minutes: null,
    distance_km: null,
  } as WorkoutEntry;
}

describe("historyRange", () => {
  it("vai do primeiro protocolo até hoje quando há um ativo", () => {
    expect(historyRange([current, old], TODAY, () => null)).toEqual({ from: "2026-12-01", to: TODAY });
  });

  it("sem protocolo ativo, vai até o fim do último", () => {
    const ended = { ...old, end_date: "2026-12-10" };
    expect(historyRange([ended], TODAY, () => null)).toEqual({ from: "2026-12-01", to: "2026-12-10" });
  });

  it("limita aos últimos 400 dias, mantendo o fim", () => {
    const veryOld = { ...old, id: "x", start_date: "2024-01-01" };
    const range = historyRange([current, veryOld], TODAY, () => null);
    expect(range?.to).toBe(TODAY);
    expect((range?.from ?? "") > "2024-01-01").toBe(true);
  });

  it("sem protocolo, não há histórico", () => {
    expect(historyRange([], TODAY, () => null)).toBeNull();
  });
});

describe("buildWorkoutHistoryStatus", () => {
  it("um protocolo novo não esconde os dias do anterior", () => {
    const entries = new Map([
      ["old", [entry("2026-12-02"), entry("2026-12-15")]],
      ["new", [entry("2026-12-22")]],
    ]);
    const status = buildWorkoutHistoryStatus([current, old], entries, TODAY);
    expect(status.range[0]).toBe("2026-12-01");
    expect(status.range.at(-1)).toBe(TODAY);
    expect([...status.entriesByDate.keys()].sort()).toEqual(["2026-12-02", "2026-12-15", "2026-12-22"]);
    expect(status.trainedCount).toBe(3);
    expect(status.partial).toBe(true);
  });

  it("sem protocolo de treino, fica vazio", () => {
    const status = buildWorkoutHistoryStatus([], new Map(), TODAY);
    expect(status.range).toEqual([]);
  });
});

describe("buildMealHistoryStatus", () => {
  it("cada dia é avaliado pelas refeições do protocolo que valia nele", () => {
    const oldDiet = { ...old, type: "diet" as const };
    const newDiet = { ...current, type: "diet" as const };
    const meals = new Map<string, MealRow[]>([
      ["old", [{ id: "m1", name: "Café", logs: new Map([["2026-12-05", { done: true, note: null }]]) }]],
      ["new", [
        { id: "m2", name: "Café", logs: new Map() },
        { id: "m3", name: "Almoço", logs: new Map() },
      ]],
    ]);
    const status = buildMealHistoryStatus([newDiet, oldDiet], meals, TODAY);
    expect(status.days[0].date).toBe("2026-12-01");
    expect(status.days.find((day) => day.date === "2026-12-05")?.done).toBe(1);
    expect(status.days.find((day) => day.date === "2026-12-05")?.total).toBe(1);
    expect(status.days.find((day) => day.date === "2026-12-22")?.total).toBe(2);
    expect(status.partial).toBe(true);
  });
});
