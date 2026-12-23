// Lê o arquivo enviado (.xlsx, .xls ou .csv) e devolve as linhas como texto, sem interpretar nada
// (a interpretação é de workout-import.ts). Roda só no servidor; o arquivo nunca é guardado.
// Cuidados: tamanho máximo, conferência do tipo real do arquivo (não só da extensão), limite do
// conteúdo descompactado do .xlsx (contra "bomba de zip") e fórmulas nunca executadas (só o valor
// já calculado que o Excel guardou é lido).
import * as XLSX from "xlsx";
import { normalizeName } from "@/lib/exercise-catalog";
import type { SheetRow } from "@/lib/import/workout-import";

export const IMPORT_MAX_FILE_BYTES = 900 * 1024;
// Conteúdo descompactado máximo de um .xlsx (um modelo preenchido tem bem menos de 1 MB).
const XLSX_MAX_UNCOMPRESSED = 20 * 1024 * 1024;
const MAX_ROWS_READ = 2100;
const MAX_COLUMNS_READ = 40;

export type ReadResult = { ok: true; rows: SheetRow[] } | { ok: false; error: string };

type Format = "xlsx" | "xls" | "csv";

function detectFormat(bytes: Uint8Array, fileName: string): Format | null {
  const name = fileName.toLowerCase();
  const zip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  const ole =
    bytes.length >= 8 &&
    [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((byte, index) => bytes[index] === byte);
  if (name.endsWith(".xlsx")) return zip ? "xlsx" : null;
  if (name.endsWith(".xls")) return ole ? "xls" : null;
  if (name.endsWith(".csv")) return !zip && !ole && !bytes.subarray(0, 4096).includes(0) ? "csv" : null;
  return null;
}

// Soma do tamanho descompactado declarado no diretório central do zip. Nulo se o zip for ilegível.
export function zipUncompressedSize(bytes: Uint8Array): number | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Fim do diretório central: assinatura 0x06054b50, nos últimos 64 KB + 22 bytes.
  const start = Math.max(0, bytes.length - 22 - 0xffff);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= start; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd === -1) return null;
  const entries = view.getUint16(eocd + 10, true);
  let offset = view.getUint32(eocd + 16, true);
  let total = 0;
  for (let n = 0; n < entries; n++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) return null;
    const uncompressed = view.getUint32(offset + 24, true);
    // 0xffffffff = zip64 (arquivo gigante): recusado.
    if (uncompressed === 0xffffffff) return null;
    total += uncompressed;
    offset += 46 + view.getUint16(offset + 28, true) + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  return total;
}

function decodeText(bytes: Uint8Array): string {
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    // CSV salvo pelo Excel em português costuma vir em Windows-1252.
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  return text.replace(/^\uFEFF/, "");
}

// CSV simples (RFC 4180): aspas, aspas dobradas e quebras de linha dentro de aspas. O separador é
// o mais frequente na primeira linha entre ";" (Excel em português), "," e tabulação.
export function parseCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? "";
  const counts = [";", ",", "\t"].map((sep) => ({ sep, n: firstLine.split(sep).length - 1 }));
  const separator = counts.sort((a, b) => b.n - a.n)[0].n > 0 ? counts[0].sep : ";";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"' && field === "") {
      quoted = true;
    } else if (char === separator) {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
      if (rows.length > MAX_ROWS_READ) break;
    } else {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.slice(0, MAX_ROWS_READ).map((cells) => cells.slice(0, MAX_COLUMNS_READ));
}

function pickSheet(workbook: XLSX.WorkBook, preferred: string): XLSX.WorkSheet | null {
  const wanted = normalizeName(preferred);
  const name =
    workbook.SheetNames.find((sheet) => normalizeName(sheet) === wanted) ??
    workbook.SheetNames.find((sheet) => normalizeName(sheet) !== "como preencher");
  return name ? (workbook.Sheets[name] ?? null) : null;
}

function readWorkbookRows(sheet: XLSX.WorkSheet): SheetRow[] {
  const data = (sheet["!data"] ?? []) as (XLSX.CellObject | undefined)[][];
  const rows: SheetRow[] = [];
  for (let r = 0; r < Math.min(data.length, MAX_ROWS_READ); r++) {
    const source = data[r] ?? [];
    const cells: string[] = [];
    const dateColumns: number[] = [];
    for (let c = 0; c < Math.min(source.length, MAX_COLUMNS_READ); c++) {
      const cell = source[c];
      if (!cell || cell.v === undefined || cell.v === null) {
        cells.push("");
        continue;
      }
      const isDate = cell.t === "d" || (cell.t === "n" && typeof cell.z === "string" && XLSX.SSF.is_date(cell.z));
      if (isDate) dateColumns.push(c);
      // Texto como está; número e data como o Excel mostra (ex.: 1:30 no descanso).
      cells.push(cell.t === "s" ? String(cell.v) : (cell.w ?? String(cell.v)));
    }
    rows.push({ cells, dateColumns: dateColumns.length ? dateColumns : undefined });
  }
  return rows;
}

export function readSheetRows(bytes: Uint8Array, fileName: string, preferredSheet: string): ReadResult {
  if (bytes.length === 0) return { ok: false, error: "O arquivo está vazio." };
  if (bytes.length > IMPORT_MAX_FILE_BYTES) {
    return { ok: false, error: "O arquivo ultrapassa 900 KB. Envie apenas a planilha do treino." };
  }

  const format = detectFormat(bytes, fileName);
  if (!format) {
    return { ok: false, error: "Formato não reconhecido. Envie uma planilha .xlsx, .xls ou .csv." };
  }

  if (format === "csv") {
    return { ok: true, rows: parseCsv(decodeText(bytes)).map((cells) => ({ cells })) };
  }

  if (format === "xlsx") {
    const size = zipUncompressedSize(bytes);
    if (size === null || size > XLSX_MAX_UNCOMPRESSED) {
      return { ok: false, error: "Não foi possível ler a planilha. Salve o arquivo novamente no Excel e envie outra vez." };
    }
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(bytes, {
      type: "array",
      dense: true,
      cellFormula: false,
      cellHTML: false,
      cellStyles: false,
      bookVBA: false,
      sheetRows: MAX_ROWS_READ,
    });
  } catch {
    return { ok: false, error: "Não foi possível ler a planilha. Salve o arquivo novamente no Excel e envie outra vez." };
  }

  const sheet = pickSheet(workbook, preferredSheet);
  if (!sheet) return { ok: false, error: "A planilha não tem nenhuma aba com dados." };
  return { ok: true, rows: readWorkbookRows(sheet) };
}
