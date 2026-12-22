// Script único (não faz parte do build): gera o modelo de planilha da importação de treino,
// public/modelos/modelo-treino-gideons-fit.xlsx, a partir de src/lib/import/workout-columns.json
// (os mesmos títulos e descrições que o leitor da planilha usa).
//
// Uso: node scripts/generate-import-templates.mjs
//
// O .xlsx é montado à mão (XML + zip) porque a versão gratuita da SheetJS não grava formatação:
// aqui o título fica destacado, a descrição de cada coluna quebra a linha e aparece inteira, as
// duas primeiras linhas ficam fixas ao rolar, a coluna Tipo sugere tipos (aceitando qualquer outro) e as colunas
// de texto já vêm como "Texto" (sem isso o Excel transforma "8-12" em data).

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const columns = JSON.parse(readFileSync(path.join(root, "src/lib/import/workout-columns.json"), "utf8"));
const OUT = path.join(root, "public/modelos/modelo-treino-gideons-fit.xlsx");

const INPUT_ROWS = 300; // linhas preparadas para preencher (a planilha aceita mais)
const TEXT_COLUMNS = new Set(["day", "name", "kind", "reps", "rest", "video", "notes"]);
const WIDTHS = { day: 20, name: 32, kind: 12, sets: 10, reps: 16, load: 12, rest: 14, minutes: 11, km: 10, video: 30, notes: 36 };
const REQUIRED_TEXT = {
  sempre: "Sim",
  forca: "Quando é feito em séries e repetições",
  cardio: "Quando é por tempo ou distância (Minutos ou Km)",
  nao: "Não (pode ficar em branco)",
};
const EXAMPLE = [
  ["A - Peito e tríceps", "Supino reto com barra", "Força", "4", "8-12", "20", "60", "", "", "", "Descer devagar"],
  ["", "Crucifixo com halteres", "", "3", "12", "8", "60", "", "", "", ""],
  ["", "Tríceps na polia", "", "3", "10-12", "", "45", "", "", "", ""],
  ["", "Esteira", "Cardio", "", "", "", "", "15", "", "", "Ritmo leve"],
  ["B - Costas e bíceps", "Puxada frontal", "", "4", "10", "35", "1:30", "", "", "", "Pegada aberta"],
  ["", "Rosca direta", "", "3", "3x12 ou 12", "", "", "", "", "", ""],
  ["", "Bicicleta", "Cardio", "", "", "", "", "20", "5", "", ""],
  ["C - Circuito", "Agachamento com salto", "Resistência", "3", "40 s", "", "20", "", "", "", "Sem pausa entre os exercícios"],
  ["", "Prancha", "Core", "3", "30 s", "", "30", "", "", "", ""],
  ["", "Mobilidade de quadril", "Mobilidade", "", "", "", "", "5", "", "", ""],
];
// Sugestões da lista da coluna Tipo (a coluna aceita qualquer outro texto).
const KIND_SUGGESTIONS = ["Força", "Hipertrofia", "Resistência", "Funcional", "Cardio", "HIIT", "Core", "Pliometria", "Mobilidade", "Alongamento"];

// ---------------------------------------------------------------------------------------------
// XML
// ---------------------------------------------------------------------------------------------

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colName = (i) => String.fromCharCode(65 + i);
const str = (ref, text, style) =>
  text === "" ? `<c r="${ref}" s="${style}"/>` : `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${esc(text)}</t></is></c>`;

// Estilos: 0 padrão; 1 título; 2 descrição; 3 célula de texto (formato @); 4 título grande;
// 5 texto com quebra; 6 título de tabela.
const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="5">
<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><i/><sz val="9"/><color rgb="FF4B5563"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="14"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF7C3AED"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF3EEFF"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left style="thin"><color rgb="FFD1D5DB"/></left><right style="thin"><color rgb="FFD1D5DB"/></right><top style="thin"><color rgb="FFD1D5DB"/></top><bottom style="thin"><color rgb="FFD1D5DB"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="49" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf numFmtId="49" fontId="2" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="49" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf numFmtId="49" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

function treinoSheet() {
  const last = colName(columns.length - 1);
  const cols = columns
    .map((c, i) => `<col min="${i + 1}" max="${i + 1}" width="${WIDTHS[c.key] ?? 14}" customWidth="1"${TEXT_COLUMNS.has(c.key) ? ' style="3"' : ""}/>`)
    .join("");
  const rows = [];
  rows.push(`<row r="1" ht="32" customHeight="1">${columns.map((c, i) => str(`${colName(i)}1`, c.header, 1)).join("")}</row>`);
  rows.push(`<row r="2" ht="110" customHeight="1">${columns.map((c, i) => str(`${colName(i)}2`, c.description, 2)).join("")}</row>`);
  for (let r = 3; r < 3 + INPUT_ROWS; r++) {
    const cells = columns
      .map((c, i) => (TEXT_COLUMNS.has(c.key) ? `<c r="${colName(i)}${r}" s="3"/>` : ""))
      .join("");
    rows.push(`<row r="${r}">${cells}</row>`);
  }
  const kindCol = colName(columns.findIndex((c) => c.key === "kind"));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<dimension ref="A1:${last}${2 + INPUT_ROWS}"/>
<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A3" sqref="A3"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${cols}</cols>
<sheetData>${rows.join("")}</sheetData>
<dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="0" showInputMessage="1" promptTitle="Tipo do treino" prompt="Escolha da lista ou escreva outro tipo." sqref="${kindCol}3:${kindCol}${2 + INPUT_ROWS}"><formula1>"${KIND_SUGGESTIONS.join(",")}"</formula1></dataValidation></dataValidations>
<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
</worksheet>`;
}

function guideSheet() {
  const rows = [];
  let r = 1;
  const row = (cells, ht) => {
    rows.push(`<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ""}>${cells.map(([text, style], i) => str(`${colName(i)}${r}`, text, style)).join("")}</row>`);
    r++;
  };
  row([["Como preencher o modelo de treino do Gideon's Fit", 4]], 24);
  row([["Preencha a aba Treino a partir da linha 3, uma linha por exercício. A linha de explicação (linha 2) pode ficar onde está: o app a ignora.", 5]], 32);
  row([["Colunas com * são obrigatórias. As outras podem ficar em branco. Depois de enviar, o app mostra tudo para você conferir e corrigir antes de salvar.", 5]], 32);
  row([["", 0]]);
  row([["Coluna", 6], ["Obrigatória?", 6], ["Para que serve", 6], ["Exemplos", 6]], 20);
  for (const c of columns) {
    row([[c.header.replace(/ \*$/, ""), 5], [REQUIRED_TEXT[c.required], 5], [c.description, 5], [c.examples, 5]], 48);
  }
  row([["", 0]]);
  row([["Exemplo de treino preenchido", 4]], 24);
  row(columns.map((c) => [c.header, 6]), 20);
  for (const example of EXAMPLE) row(example.map((text) => [text, 5]));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetViews><sheetView workbookViewId="0"/></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols><col min="1" max="1" width="24" customWidth="1"/><col min="2" max="2" width="26" customWidth="1"/><col min="3" max="3" width="60" customWidth="1"/><col min="4" max="4" width="34" customWidth="1"/>${columns
    .slice(4)
    .map((_, i) => `<col min="${i + 5}" max="${i + 5}" width="14" customWidth="1"/>`)
    .join("")}</cols>
<sheetData>${rows.join("")}</sheetData>
<pageMargins left="0.5" right="0.5" top="0.75" bottom="0.75" header="0.3" footer="0.3"/>
</worksheet>`;
}

const files = {
  "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`,
  "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`,
  "docProps/core.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>Modelo de treino - Gideon's Fit</dc:title><dc:creator>Gideon's Fit</dc:creator>
</cp:coreProperties>`,
  "docProps/app.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Gideon's Fit</Application></Properties>`,
  "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<bookViews><workbookView activeTab="0"/></bookViews>
<sheets><sheet name="Treino" sheetId="1" r:id="rId1"/><sheet name="Como preencher" sheetId="2" r:id="rId2"/></sheets>
</workbook>`,
  "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`,
  "xl/styles.xml": STYLES,
  "xl/worksheets/sheet1.xml": treinoSheet(),
  "xl/worksheets/sheet2.xml": guideSheet(),
};

// ---------------------------------------------------------------------------------------------
// Zip (deflate), sem dependência
// ---------------------------------------------------------------------------------------------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

function zip(entries) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  // Data fixa (1/1/2026): o arquivo gerado é sempre igual para o mesmo conteúdo.
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const [name, content] of Object.entries(entries)) {
    const nameBuf = Buffer.from(name, "utf8");
    const data = Buffer.from(content, "utf8");
    const compressed = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // nomes em UTF-8
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(dosTime, 10);
    local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(dosTime, 12);
    central.writeUInt16LE(dosDate, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBuf);
    offset += local.length + nameBuf.length + compressed.length;
  }
  const centralSize = centrals.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(entries).length, 8);
  end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, zip(files));
console.log("gerado:", path.relative(root, OUT));
