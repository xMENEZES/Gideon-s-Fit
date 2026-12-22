import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { parseCsv, readSheetRows, zipUncompressedSize, IMPORT_MAX_FILE_BYTES } from "@/lib/import/read-sheet";
import { parseWorkoutRows } from "@/lib/import/workout-import";

const TEMPLATE = path.join(process.cwd(), "public/modelos/modelo-treino-gideons-fit.xlsx");

function xlsxBytes(rows: unknown[][], sheetName = "Treino"): Uint8Array {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), sheetName);
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
}

const text = (s: string) => new TextEncoder().encode(s);

describe("modelo de planilha", () => {
  it("é lido, a linha de descrição é ignorada e vazio não vira treino", () => {
    const bytes = new Uint8Array(readFileSync(TEMPLATE));
    const read = readSheetRows(bytes, "modelo-treino-gideons-fit.xlsx", "Treino");
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(read.rows[0].cells.slice(0, 2)).toEqual(["Dia *", "Exercício *"]);
    expect(parseWorkoutRows(read.rows)).toMatchObject({ ok: false, error: expect.stringContaining("nenhum exercício") });
  });

  it("descompactado fica bem abaixo do limite", () => {
    const size = zipUncompressedSize(new Uint8Array(readFileSync(TEMPLATE)));
    expect(size).not.toBeNull();
    expect(size!).toBeLessThan(2 * 1024 * 1024);
  });
});

describe("leitura de .xlsx", () => {
  it("lê a aba Treino mesmo que não seja a primeira", () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["outra"]]), "Capa");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Dia", "Exercício"], ["A", "Supino"]]), "Treino");
    const bytes = new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
    const read = readSheetRows(bytes, "x.xlsx", "Treino");
    expect(read).toMatchObject({ ok: true, rows: [{ cells: ["Dia", "Exercício"] }, { cells: ["A", "Supino"] }] });
  });

  it("números e fórmulas viram o texto calculado, sem executar nada", () => {
    const ws = XLSX.utils.aoa_to_sheet([["Dia", "Exercício", "Séries"], ["A", "Supino", 3]]);
    ws["C3"] = { t: "n", v: 6, f: "C2*2" };
    ws["!ref"] = "A1:C3";
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Treino");
    const read = readSheetRows(new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" })), "x.xlsx", "Treino");
    expect(read.ok && read.rows[1].cells[2]).toBe("3");
    expect(read.ok && read.rows[2].cells[2]).toBe("6");
  });

  it("recusa extensão trocada, arquivo vazio e arquivo grande", () => {
    const xlsx = xlsxBytes([["Dia", "Exercício"]]);
    expect(readSheetRows(xlsx, "treino.csv", "Treino")).toMatchObject({ ok: false });
    expect(readSheetRows(text("Dia;Exercício"), "treino.xlsx", "Treino")).toMatchObject({ ok: false });
    expect(readSheetRows(new Uint8Array(), "treino.xlsx", "Treino")).toMatchObject({ ok: false, error: "O arquivo está vazio." });
    expect(readSheetRows(new Uint8Array(IMPORT_MAX_FILE_BYTES + 1), "treino.csv", "Treino")).toMatchObject({ ok: false });
    expect(readSheetRows(text("x"), "treino.pdf", "Treino")).toMatchObject({ ok: false });
  });

  it("recusa zip que declara conteúdo descompactado grande demais", () => {
    const bytes = xlsxBytes([["Dia", "Exercício"]]);
    const view = new DataView(bytes.buffer);
    // Altera o tamanho descompactado declarado da primeira entrada do diretório central.
    for (let i = bytes.length - 22; i >= 0; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        const central = view.getUint32(i + 16, true);
        view.setUint32(central + 24, 50 * 1024 * 1024, true);
        break;
      }
    }
    expect(readSheetRows(bytes, "x.xlsx", "Treino")).toMatchObject({ ok: false });
  });
});

describe("leitura de .csv", () => {
  it("ponto e vírgula do Excel em português, aspas e acentos", () => {
    const rows = parseCsv('Dia;Exercício;Repetições\r\nA;"Supino; reto";8-12\r\n;"Rosca ""W""";10\r\n');
    expect(rows).toEqual([
      ["Dia", "Exercício", "Repetições"],
      ["A", "Supino; reto", "8-12"],
      ["", 'Rosca "W"', "10"],
    ]);
  });

  it("vírgula e tabulação", () => {
    expect(parseCsv("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCsv("a\tb\n1\t2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("arquivo em Windows-1252 (CSV salvo pelo Excel) mantém os acentos", () => {
    const latin1 = new Uint8Array([...Buffer.from("Dia;Exerc", "latin1"), 0xed, ...Buffer.from("cio\nA;Supino", "latin1")]);
    const read = readSheetRows(latin1, "t.csv", "Treino");
    expect(read).toMatchObject({ ok: true, rows: [{ cells: ["Dia", "Exercício"] }, { cells: ["A", "Supino"] }] });
  });

  it("repetições como 8-12 continuam texto (não viram data)", () => {
    const read = readSheetRows(text("Dia;Exercício;Séries;Repetições\nA;Supino;3;8-12"), "t.csv", "Treino");
    const parsed = read.ok ? parseWorkoutRows(read.rows) : null;
    expect(parsed).toMatchObject({ ok: true, days: [{ exercises: [{ reps: "8-12", sets: "3" }] }] });
  });
});
