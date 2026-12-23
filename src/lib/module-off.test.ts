import { describe, expect, it } from "vitest";
import { isOffDay, isOffNow, type OffRange } from "@/lib/module-off";
import {
  buildMealRangeStatus,
  buildMealStatus,
  buildWorkoutRangeStatus,
  buildWorkoutStatus,
  type MealRow,
  type ProtocolPeriod,
  type WorkoutEntry,
} from "@/lib/status";
import { dayMarks } from "@/lib/status-select";

const TODAY = "2026-10-10";

const diet: ProtocolPeriod = { id: "d1", type: "diet", start_date: "2026-10-01", end_date: "2026-11-01", is_active: true };
const workout: ProtocolPeriod = { id: "w1", type: "workout", start_date: "2026-10-01", end_date: "2026-11-01", is_active: true };

const meals: MealRow[] = [
  { id: "m1", name: "Café", logs: new Map([["2026-10-01", { done: true, note: null }], ["2026-10-02", { done: true, note: null }]]) },
  { id: "m2", name: "Almoço", logs: new Map([["2026-10-01", { done: true, note: null }]]) },
];

const entry = (date: string): WorkoutEntry => ({
  date, day: "A", exercise: "Supino", weight_kg: 20, reps_done: 10, duration_minutes: null, distance_km: null,
});

describe("períodos desligados", () => {
  const ranges: OffRange[] = [{ from: "2026-10-03", to: "2026-10-05" }, { from: "2026-10-08", to: null }];

  it("dia dentro de um período fechado ou aberto", () => {
    expect(isOffDay(ranges, "2026-10-02")).toBe(false);
    expect(isOffDay(ranges, "2026-10-03")).toBe(true);
    expect(isOffDay(ranges, "2026-10-05")).toBe(true);
    expect(isOffDay(ranges, "2026-10-06")).toBe(false);
    expect(isOffDay(ranges, "2026-10-08")).toBe(true);
    expect(isOffDay(ranges, "2027-01-01")).toBe(true);
    expect(isOffDay(undefined, "2026-10-03")).toBe(false);
  });

  it("desligada agora só com período aberto que já começou", () => {
    expect(isOffNow(ranges, TODAY)).toBe(true);
    expect(isOffNow([{ from: "2026-10-03", to: "2026-10-05" }], TODAY)).toBe(false);
    expect(isOffNow([{ from: "2026-10-11", to: null }], TODAY)).toBe(false);
    expect(isOffNow([], TODAY)).toBe(false);
  });
});

describe("Status com a Dieta desligada", () => {
  // Desligada desde 03/10 (sem religar): só 01 e 02 são avaliados; hoje some.
  const off: OffRange[] = [{ from: "2026-10-03", to: null }];

  it("o que foi feito antes continua; depois de desligar, nada é avaliado", () => {
    const status = buildMealStatus(diet, TODAY, meals, off);
    expect(status.days.map((day) => day.date)).toEqual(["2026-10-01", "2026-10-02"]);
    expect(status.closedDays).toBe(2);
    expect(status.expectedTotal).toBe(4);
    expect(status.doneTotal).toBe(3);
    expect(status.days.some((day) => day.inProgress)).toBe(false);
  });

  it("religada: o intervalo desligado fica de fora e a avaliação volta", () => {
    const status = buildMealStatus(diet, TODAY, meals, [{ from: "2026-10-03", to: "2026-10-07" }]);
    expect(status.days.map((day) => day.date)).toEqual([
      "2026-10-01", "2026-10-02", "2026-10-08", "2026-10-09", "2026-10-10",
    ]);
    expect(status.closedDays).toBe(4);
  });

  it("intervalo livre (atalhos) também ignora os dias desligados", () => {
    const status = buildMealRangeStatus([diet], new Map([["d1", meals]]), "2026-10-01", TODAY, TODAY, off);
    expect(status.days.map((day) => day.date)).toEqual(["2026-10-01", "2026-10-02"]);
  });

  it("sem período desligado, nada muda", () => {
    expect(buildMealStatus(diet, TODAY, meals).days).toHaveLength(10);
  });

  it("no calendário, dia desligado fica só com o contorno", () => {
    const status = buildMealStatus(diet, TODAY, meals, off);
    const byDate = new Map(status.days.map((day) => [day.date, day]));
    const marks = (date: string) =>
      dayMarks({ date, today: TODAY, inWorkoutRange: false, trained: false, workoutDone: false, rest: false, mealDay: byDate.get(date) });
    expect(marks("2026-10-01").diet).toBe("complete");
    expect(marks("2026-10-02").diet).toBe("partial");
    expect(marks("2026-10-05").diet).toBe("none");
  });
});

describe("Status com o Treino desligado", () => {
  const off: OffRange[] = [{ from: "2026-10-04", to: null }];

  it("dias desligados saem do período e dos dias treinados", () => {
    const status = buildWorkoutStatus(workout, TODAY, [entry("2026-10-02"), entry("2026-10-06")], off);
    expect(status.range).toEqual(["2026-10-01", "2026-10-02", "2026-10-03"]);
    expect(status.trainedCount).toBe(1);
  });

  it("intervalo livre também ignora os dias desligados", () => {
    const status = buildWorkoutRangeStatus([workout], new Map([["w1", [entry("2026-10-02")]]]), "2026-10-01", TODAY, off);
    expect(status.range).toEqual(["2026-10-01", "2026-10-02", "2026-10-03"]);
  });
});
