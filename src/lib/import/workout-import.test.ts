import { describe, expect, it } from "vitest";
import {
  buildWorkoutPayload,
  countDraftErrors,
  emptyDraftExercise,
  exerciseErrors,
  normalizeDecimal,
  normalizeInteger,
  normalizeRest,
  parseWorkoutRows,
  structureErrors,
  suggestCatalogName,
  type DraftDay,
  type SheetRow,
} from "@/lib/import/workout-import";
import { WORKOUT_COLUMNS } from "@/lib/import/workout-columns";
import type { CatalogItem } from "@/lib/exercise-catalog";

const HEADERS = WORKOUT_COLUMNS.map((c) => c.header);
const DESCRIPTIONS = WORKOUT_COLUMNS.map((c) => c.description);
// Linha no formato do modelo: Dia, Exercício, Tipo, Séries, Repetições, Carga, Descanso, Minutos, Km, Vídeo, Observação.
const r = (...cells: string[]): SheetRow => ({ cells });

function parse(rows: SheetRow[]) {
  const result = parseWorkoutRows(rows);
  if (!result.ok) throw new Error(result.error);
  return result;
}

describe("colunas do modelo", () => {
  it("toda coluna tem descrição e as obrigatórias têm asterisco", () => {
    for (const column of WORKOUT_COLUMNS) {
      expect(column.description.length).toBeGreaterThan(20);
      expect(column.header.endsWith(" *")).toBe(column.required === "sempre");
    }
  });
});

describe("conversão das células", () => {
  it("inteiros", () => {
    expect(normalizeInteger("3")).toBe("3");
    expect(normalizeInteger("3.0")).toBe("3");
    expect(normalizeInteger("4 séries")).toBe("4");
    expect(normalizeInteger("20 min")).toBe("20");
    expect(normalizeInteger("três")).toBe("três");
  });

  it("decimais com vírgula ou ponto", () => {
    expect(normalizeDecimal("12,5")).toBe("12.5");
    expect(normalizeDecimal("12.5 kg")).toBe("12.5");
    expect(normalizeDecimal("5 km")).toBe("5");
    expect(normalizeDecimal("leve")).toBe("leve");
  });

  it("descanso em segundos", () => {
    expect(normalizeRest("90")).toBe("90");
    expect(normalizeRest("90s")).toBe("90");
    expect(normalizeRest("45 seg")).toBe("45");
    expect(normalizeRest("1:30")).toBe("90");
    expect(normalizeRest("1'30")).toBe("90");
    expect(normalizeRest("1'30\"")).toBe("90");
    expect(normalizeRest("2 min")).toBe("120");
    expect(normalizeRest("1min30")).toBe("90");
    expect(normalizeRest("")).toBe("");
    expect(normalizeRest("curto")).toBe("curto");
  });
});

describe("leitura das linhas", () => {
  it("ignora a linha de descrição do modelo e herda o dia das linhas em branco", () => {
    const { days, notices } = parse([
      r(...HEADERS),
      r(...DESCRIPTIONS),
      r("A - Peito", "Supino reto", "Força", "4", "8-12", "20", "60", "", "", "", "Descer devagar"),
      r("", "Crucifixo", "", "3", "12"),
      r(),
      r("B - Costas", "Puxada frontal", "", "4", "10", "35,5", "1:30"),
      r("", "Esteira", "", "", "", "", "", "20", "", "", ""),
    ]);
    expect(notices).toEqual([]);
    expect(days.map((d) => d.name)).toEqual(["A - Peito", "B - Costas"]);
    expect(days[0].exercises).toHaveLength(2);
    expect(days[0].exercises[0]).toMatchObject({ row: 3, kind: "strength", sets: "4", reps: "8-12", load: "20", rest: "60", notes: "Descer devagar" });
    expect(days[1].exercises[0]).toMatchObject({ load: "35.5", rest: "90" });
    // Sem Tipo, com só Minutos: cardio.
    expect(days[1].exercises[1]).toMatchObject({ kind: "cardio", name: "Esteira", minutes: "20" });
    expect(countDraftErrors(days)).toBe(0);
  });

  it("aceita colunas em branco, fora de ordem e com outros títulos", () => {
    const { days } = parse([
      r("Exercício", "Reps", "Séries", "Dia"),
      r("Agachamento", "10", "3", "Pernas"),
    ]);
    expect(days[0]).toMatchObject({ name: "Pernas" });
    expect(days[0].exercises[0]).toMatchObject({ name: "Agachamento", sets: "3", reps: "10", video: "", notes: "" });
  });

  it("encontra os títulos mesmo com linhas antes deles", () => {
    const { days } = parse([r("Treino do João"), r(), r("Dia", "Exercício", "Séries", "Repetições"), r("A", "Remada", "3", "12")]);
    expect(days[0].exercises[0].row).toBe(4);
  });

  it("separa 3x12 escrito numa coluna só", () => {
    const { days } = parse([r("Dia", "Exercício", "Séries", "Repetições"), r("A", "Rosca", "3x12", ""), r("", "Tríceps", "", "4 x 10-12")]);
    expect(days[0].exercises[0]).toMatchObject({ sets: "3", reps: "12" });
    expect(days[0].exercises[1]).toMatchObject({ sets: "4", reps: "10-12" });
  });

  it("junta linhas do mesmo dia que aparecem separadas", () => {
    const { days } = parse([
      r("Dia", "Exercício", "Séries", "Repetições"),
      r("A", "Supino", "3", "10"),
      r("B", "Remada", "3", "10"),
      r("a", "Crucifixo", "3", "12"),
    ]);
    expect(days.map((d) => d.exercises.length)).toEqual([2, 1]);
  });

  it("tipo livre vira etiqueta; o jeito de registrar vem do tipo conhecido ou das colunas", () => {
    const { days, notices } = parse([
      r("Dia", "Exercício", "Tipo", "Séries", "Repetições", "Minutos", "Km"),
      r("C - Circuito", "Agachamento com salto", "Resistência", "3", "40 s"),
      r("", "Mobilidade de quadril", "Mobilidade", "", "", "5"),
      r("", "Corrida", "Cardio", "", "", "", "3"),
      r("", "Supino", "f", "4", "10"),
      r("", "Bike", "c", "", "", "20"),
      r("", "Remada", "", "3", "12"),
    ]);
    expect(notices).toEqual([]);
    expect(days[0].exercises.map((e) => [e.kind, e.category])).toEqual([
      ["strength", "Resistência"],
      ["cardio", "Mobilidade"],
      ["cardio", "Cardio"],
      ["strength", "Força"],
      ["cardio", "Cardio"],
      ["strength", ""],
    ]);
    expect(countDraftErrors(days)).toBe(0);
    expect(exerciseErrors({ ...days[0].exercises[0], category: "x".repeat(41) })).toHaveProperty("category");
  });

  it("avisa dia faltando e repetições que viraram data", () => {
    const result = parse([
      r("Dia", "Exercício", "Tipo", "Séries", "Repetições"),
      { cells: ["", "Supino", "Funcional", "3", "12/ago"], dateColumns: [4] },
    ]);
    const messages = result.notices.map((n) => n.message).join(" | ");
    expect(messages).toContain("primeira linha de exercícios precisa do nome do Dia");
    expect(messages).toContain("converteu as repetições em data");
    expect(result.days[0].exercises[0]).toMatchObject({ kind: "strength", category: "Funcional" });
    expect(result.days[0].name).toBe("");
    expect(countDraftErrors(result.days)).toBeGreaterThan(0);
  });

  it("recusa planilha sem títulos ou sem exercícios", () => {
    expect(parseWorkoutRows([r("Nome", "Peso"), r("Supino", "20")])).toMatchObject({ ok: false });
    expect(parseWorkoutRows([r(...HEADERS), r(...DESCRIPTIONS)])).toMatchObject({
      ok: false,
      error: expect.stringContaining("nenhum exercício"),
    });
  });
});

describe("conferência", () => {
  const strength = { ...emptyDraftExercise(), name: "Supino", sets: "3", reps: "10" };

  it("aponta o campo com problema", () => {
    expect(exerciseErrors(strength)).toEqual({});
    expect(exerciseErrors({ ...strength, sets: "" })).toHaveProperty("sets");
    expect(exerciseErrors({ ...strength, sets: "abc" }).sets).toBe("Use apenas números");
    expect(exerciseErrors({ ...strength, rest: "2" })).toHaveProperty("rest");
    expect(exerciseErrors({ ...strength, load: "10000" })).toHaveProperty("load");
    expect(exerciseErrors({ ...strength, video: "javascript:alert(1)" })).toHaveProperty("video");
    expect(exerciseErrors({ ...strength, name: "S" })).toHaveProperty("name");
    expect(exerciseErrors({ ...emptyDraftExercise("cardio"), name: "Esteira" })).toHaveProperty("minutes");
    expect(exerciseErrors({ ...emptyDraftExercise("cardio"), name: "Esteira", km: "5" })).toEqual({});
  });

  it("limites de dias e de exercícios", () => {
    const day = (n: number): DraftDay => ({ name: `Dia ${n}`, exercises: [strength] });
    expect(structureErrors(Array.from({ length: 14 }, (_, i) => day(i)))).toEqual([]);
    expect(structureErrors(Array.from({ length: 15 }, (_, i) => day(i)))[0]).toContain("limite é 14");
    expect(structureErrors([{ name: "A", exercises: Array(41).fill(strength) }])[0]).toContain("limite é 40");
    expect(structureErrors([{ name: "A", exercises: [] }])[0]).toContain("não tem exercícios");
  });
});

describe("gravação", () => {
  it("monta o que vai para o banco, por tipo", () => {
    const built = buildWorkoutPayload([
      {
        name: " Treino A ",
        exercises: [
          { ...emptyDraftExercise(), row: 3, name: "Supino", sets: "3", reps: "10", load: "20.5", rest: "60", video: "https://youtu.be/x", category: " Hipertrofia " },
          { ...emptyDraftExercise("cardio"), name: "Esteira", minutes: "20", sets: "9", notes: "  leve " },
        ],
      },
    ]);
    expect(built).toEqual({
      days: [
        {
          name: "Treino A",
          exercises: [
            { kind: "strength", name: "Supino", sets: 3, reps: "10", rest_seconds: 60, recommended_load_kg: 20.5, target_minutes: null, target_distance_km: null, video_url: "https://youtu.be/x", notes: null, category: "Hipertrofia" },
            { kind: "cardio", name: "Esteira", sets: null, reps: null, rest_seconds: null, recommended_load_kg: null, target_minutes: 20, target_distance_km: null, video_url: null, notes: "leve", category: null },
          ],
        },
      ],
    });
  });

  it("recusa o que não passa na conferência ou vem fora do formato", () => {
    expect(buildWorkoutPayload([{ name: "A", exercises: [{ ...emptyDraftExercise(), name: "Supino" }] }])).toHaveProperty("error");
    expect(buildWorkoutPayload([])).toHaveProperty("error");
    expect(buildWorkoutPayload("x")).toHaveProperty("error");
    expect(buildWorkoutPayload([{ name: "A", exercises: [{ name: "Supino" }] }])).toHaveProperty("error");
    expect(buildWorkoutPayload([{ name: "A", exercises: [{ ...emptyDraftExercise(), name: "x".repeat(500) }] }])).toHaveProperty("error");
  });
});

describe("sugestão do catálogo", () => {
  const item = (name: string): CatalogItem => ({ id: name, name, group: "peito", own: false });
  const catalog = [item("Supino reto com barra"), item("Agachamento livre"), item("Remada curvada")];

  it("sugere nome parecido e não sugere o que já está no catálogo", () => {
    expect(suggestCatalogName(catalog, "Supino reto com barras")).toBe("Supino reto com barra");
    expect(suggestCatalogName(catalog, "agachamento livri")).toBe("Agachamento livre");
    expect(suggestCatalogName(catalog, "Agachamento livre")).toBeNull();
    expect(suggestCatalogName(catalog, "Leg press")).toBeNull();
    expect(suggestCatalogName(catalog, "Rem")).toBeNull();
  });
});

describe("nome do dia", () => {
  it("uma letra só vira Treino A", () => {
    const result = parseWorkoutRows([r("Dia", "Exercício", "Séries", "Repetições"), r("a", "Supino", "3", "10"), r("B", "Remada", "3", "10")]);
    expect(result.ok && result.days.map((d) => d.name)).toEqual(["Treino A", "Treino B"]);
  });
});
