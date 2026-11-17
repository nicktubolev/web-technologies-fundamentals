import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  LevelFormat,
  PageBreak,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { ROOT, type Block, type LabReport } from "./blocks.ts";
import { LABS } from "./labs/index.ts";

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const CM = 567;
const FONT = "Times New Roman";
const SIZE = 28;
const LINE = 360;
const INDENT = Math.round(1.25 * CM);
const CONTENT_WIDTH_PX = 620;

const STUDENT = { name: "Туболев М. Р.", group: "ІП-34", variant: 16 } as const;

const TITLE_PAGE = {
  institution: [
    "Міністерство освіти і науки України",
    "Національний технічний університет України",
    "«Київський політехнічний інститут імені Ігоря Сікорського»",
    "Кафедра інформаційних систем та технологій",
  ],
  discipline: "з курсу «Основи WEB технологій»",
  author: `Виконав: студент групи ${STUDENT.group} ${STUDENT.name}`,
  variant: `Варіант ${STUDENT.variant}`,
  reviewer: "Перевірив: ______________________",
  year: "Київ — 2026",
};

/** Figures, listings and tables are numbered per report in reading order. */
function numberCaptions(blocks: readonly Block[]): Block[] {
  const counters = { figure: 0, code: 0, table: 0 };
  return blocks.map((block) => {
    switch (block.kind) {
      case "figure":
      case "placeholder":
        counters.figure += 1;
        return { ...block, caption: `Рисунок ${counters.figure} — ${block.caption}` };
      case "code":
        counters.code += 1;
        return { ...block, caption: `Лістинг ${counters.code} — ${block.caption}` };
      case "table":
        counters.table += 1;
        return { ...block, caption: `Таблиця ${counters.table} — ${block.caption}` };
      default:
        return block;
    }
  });
}

function pngSize(file: string) {
  const buffer = readFileSync(file);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function imageBox(file: string) {
  const { width, height } = pngSize(file);
  const scale = Math.min(1, CONTENT_WIDTH_PX / (width / 2));
  return { width: Math.round((width / 2) * scale), height: Math.round((height / 2) * scale) };
}

const text = (value: string, bold = false) => new TextRun({ text: value, bold, font: FONT, size: SIZE });

const bodyParagraph = (value: string) =>
  new Paragraph({ children: [text(value)], alignment: AlignmentType.JUSTIFIED, spacing: { line: LINE }, indent: { firstLine: INDENT } });

const headingParagraph = (value: string) =>
  new Paragraph({ children: [text(value, true)], alignment: AlignmentType.LEFT, keepNext: true, spacing: { line: LINE, before: 240, after: 120 } });

const captionParagraph = (value: string) =>
  new Paragraph({
    children: [new TextRun({ text: value, font: FONT, size: 24 })],
    alignment: AlignmentType.CENTER,
    spacing: { line: 240, before: 60, after: 240 },
  });

const codeParagraph = (line: string, first: boolean, last: boolean) =>
  new Paragraph({
    children: [new TextRun({ text: line === "" ? " " : line, font: "Courier New", size: 18 })],
    alignment: AlignmentType.LEFT,
    keepNext: !last,
    spacing: { line: 240, before: first ? 60 : 0, after: last ? 60 : 0 },
    shading: { type: ShadingType.CLEAR, fill: "F4F4F4" },
  });

function tableBlock(block: Extract<Block, { kind: "table" }>): (Table | Paragraph)[] {
  const cell = (value: string, bold: boolean, width: number) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      shading: bold ? { type: ShadingType.CLEAR, fill: "EFEFEF" } : undefined,
      children: [
        new Paragraph({
          children: [new TextRun({ text: value, bold, font: FONT, size: 24 })],
          alignment: AlignmentType.LEFT,
          spacing: { line: 240, before: 40, after: 40 },
        }),
      ],
    });

  const table = new Table({
    columnWidths: [...block.widths],
    width: { size: block.widths.reduce((sum, value) => sum + value, 0), type: WidthType.DXA },
    rows: [
      new TableRow({ tableHeader: true, children: block.headers.map((header, i) => cell(header, true, block.widths[i]!)) }),
      ...block.rows.map((row) => new TableRow({ children: row.map((value, i) => cell(value, false, block.widths[i]!)) })),
    ],
  });
  return [new Paragraph({ children: [new TextRun({ text: block.caption, font: FONT, size: 24 })], keepNext: true, spacing: { before: 120, after: 60 } }), table, new Paragraph({ children: [] })];
}

let listInstance = 0;

function renderBlock(lab: LabReport, block: Block): (Paragraph | Table)[] {
  switch (block.kind) {
    case "heading":
      return [headingParagraph(block.text)];
    case "paragraph":
      return [bodyParagraph(block.text)];
    case "bullets":
    case "numbered":
      // Each numbered list gets its own instance so it restarts from 1.
      listInstance += 1;
      return block.items.map(
        (item) =>
          new Paragraph({
            children: [text(item)],
            alignment: AlignmentType.JUSTIFIED,
            spacing: { line: LINE },
            numbering: { reference: block.kind === "bullets" ? "dashes" : "decimals", level: 0, instance: listInstance },
          }),
      );
    case "code": {
      const lines = block.code.split("\n");
      return [...lines.map((line, i) => codeParagraph(line, i === 0, i === lines.length - 1)), captionParagraph(block.caption)];
    }
    case "figure": {
      const file = assetPath(lab, block.image);
      return [
        new Paragraph({
          children: [new ImageRun({ type: "png", data: readFileSync(file), transformation: imageBox(file) })],
          alignment: AlignmentType.CENTER,
          keepNext: true,
          spacing: { before: 120, after: 60 },
        }),
        captionParagraph(block.caption),
      ];
    }
    case "placeholder": {
      const border = { style: BorderStyle.DASHED, size: 6, color: "888888", space: 8 };
      return [
        new Paragraph({
          children: [new TextRun({ text: `[${block.text}]`, italics: true, font: FONT, size: 24, color: "666666" })],
          alignment: AlignmentType.CENTER,
          keepNext: true,
          border: { top: border, bottom: border, left: border, right: border },
          spacing: { before: 600, after: 600 },
        }),
        captionParagraph(block.caption),
      ];
    }
    case "table":
      return tableBlock(block);
  }
}

function titlePage(lab: LabReport): Paragraph[] {
  const centered = (value: string, spacing: { before?: number; after?: number } = {}, bold = false) =>
    new Paragraph({ children: [text(value, bold)], alignment: AlignmentType.CENTER, spacing: { line: LINE, ...spacing } });
  const right = (value: string, before = 0) =>
    new Paragraph({ children: [text(value)], alignment: AlignmentType.RIGHT, spacing: { line: LINE, before } });

  return [
    ...TITLE_PAGE.institution.map((line) => centered(line)),
    centered("ЗВІТ", { before: 2400 }, true),
    centered(`про виконання лабораторної роботи № ${lab.number}`),
    centered(TITLE_PAGE.discipline),
    centered(`на тему: «${lab.topic}»`, { before: 240 }),
    right(TITLE_PAGE.author, 2000),
    right(TITLE_PAGE.variant),
    right(TITLE_PAGE.reviewer, 240),
    centered(TITLE_PAGE.year, { before: 3600 }),
    new Paragraph({ children: [new PageBreak()] }),
  ];
}

function assetPath(lab: LabReport, image: string) {
  return join(ROOT, lab.dir, "report", "assets", image);
}

function reportName(lab: LabReport) {
  return `Звіт_ЛР${lab.number}_Web_Туболев`;
}

async function buildDocx(lab: LabReport, blocks: Block[], file: string) {
  const listIndent = { indent: { left: INDENT + 284, hanging: 284 } };
  const document = new Document({
    creator: STUDENT.name,
    title: `Звіт до лабораторної роботи №${lab.number} — ${lab.topic}`,
    styles: { default: { document: { run: { font: FONT, size: SIZE }, paragraph: { spacing: { line: LINE } } } } },
    numbering: {
      config: [
        { reference: "dashes", levels: [{ level: 0, format: LevelFormat.BULLET, text: "–", alignment: AlignmentType.LEFT, style: { paragraph: listIndent } }] },
        { reference: "decimals", levels: [{ level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: listIndent } }] },
      ],
    },
    sections: [
      {
        properties: { page: { margin: { top: 2 * CM, bottom: 2 * CM, left: 3 * CM, right: Math.round(1.5 * CM) } } },
        children: [...titlePage(lab), ...blocks.flatMap((block) => renderBlock(lab, block))],
      },
    ],
  });
  writeFileSync(file, await Packer.toBuffer(document));
}

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function blockHtml(lab: LabReport, block: Block): string {
  switch (block.kind) {
    case "heading":
      return `<h2>${escapeHtml(block.text)}</h2>`;
    case "paragraph":
      return `<p>${escapeHtml(block.text)}</p>`;
    case "bullets":
      return `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
    case "numbered":
      return `<ol>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>`;
    case "code":
      return `<pre>${escapeHtml(block.code)}</pre><div class="caption">${escapeHtml(block.caption)}</div>`;
    case "figure":
      return `<figure><img src="file://${assetPath(lab, block.image)}" style="width:${imageBox(assetPath(lab, block.image)).width}px"><figcaption>${escapeHtml(block.caption)}</figcaption></figure>`;
    case "placeholder":
      return `<figure><div class="placeholder">[${escapeHtml(block.text)}]</div><figcaption>${escapeHtml(block.caption)}</figcaption></figure>`;
    case "table":
      return `<div class="table-caption">${escapeHtml(block.caption)}</div><table>
        <tr>${block.headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr>
        ${block.rows.map((row) => `<tr>${row.map((value) => `<td>${escapeHtml(value)}</td>`).join("")}</tr>`).join("")}
      </table>`;
  }
}

function buildPdf(lab: LabReport, blocks: Block[], htmlFile: string, pdfFile: string) {
  const html = `<!doctype html><meta charset="utf-8">
<style>
  @page{size:A4;margin:2cm 1.5cm 2cm 3cm}
  body{font-family:'Times New Roman',serif;font-size:14pt;line-height:1.5;text-align:justify;color:#000;margin:0}
  p{margin:0;text-indent:1.25cm}
  h2{font-size:14pt;font-weight:700;text-align:left;margin:12pt 0 6pt;page-break-after:avoid}
  ul,ol{margin:0 0 0 1.25cm;padding-left:0.6cm}
  ul{list-style-type:"– "}
  pre{font-family:'Courier New',monospace;font-size:9pt;line-height:1.2;background:#f4f4f4;padding:6pt 8pt;white-space:pre-wrap;text-align:left;margin:6pt 0 0}
  .caption,figcaption{text-align:center;font-size:12pt;text-indent:0;margin:3pt 0 12pt}
  .table-caption{font-size:12pt;margin:6pt 0 3pt}
  figure{margin:6pt 0 0;text-align:center;page-break-inside:avoid}
  figure img{max-width:100%}
  .placeholder{border:1px dashed #888;color:#666;font-style:italic;font-size:12pt;padding:40pt 12pt}
  table{border-collapse:collapse;width:100%;font-size:12pt;page-break-inside:avoid;margin-bottom:12pt}
  th,td{border:1px solid #000;padding:3pt 5pt;text-align:left;vertical-align:top;line-height:1.2}
  th{background:#efefef}
  .title{text-align:center;page-break-after:always;height:25.5cm;display:flex;flex-direction:column}
  .title p{text-indent:0}
  .title .who{text-align:right;margin-top:3cm}
  .title .year{margin-top:auto}
</style>
<div class="title">
  ${TITLE_PAGE.institution.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
  <p style="margin-top:4cm"><b>ЗВІТ</b></p>
  <p>про виконання лабораторної роботи № ${lab.number}</p>
  <p>${escapeHtml(TITLE_PAGE.discipline)}</p>
  <p style="margin-top:12pt">на тему: «${escapeHtml(lab.topic)}»</p>
  <div class="who"><p>${escapeHtml(TITLE_PAGE.author)}</p><p>${escapeHtml(TITLE_PAGE.variant)}</p><p style="margin-top:12pt">${escapeHtml(TITLE_PAGE.reviewer)}</p></div>
  <p class="year">${escapeHtml(TITLE_PAGE.year)}</p>
</div>
${blocks.map((block) => blockHtml(lab, block)).join("\n")}`;

  writeFileSync(htmlFile, html);
  execFileSync(CHROME, ["--headless", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=5000", `--print-to-pdf=${pdfFile}`, `file://${htmlFile}`], {
    stdio: "ignore",
  });
  rmSync(htmlFile);
}

const only = process.argv.slice(2).map(Number);
for (const lab of LABS.filter((l) => only.length === 0 || only.includes(l.number))) {
  const dir = join(ROOT, lab.dir, "report");
  mkdirSync(dir, { recursive: true });
  const blocks = numberCaptions(lab.blocks);
  for (const block of blocks) {
    if (block.kind === "figure" && !existsSync(assetPath(lab, block.image))) {
      throw new Error(`ЛР${lab.number}: немає ${block.image}. Спершу bun run shots`);
    }
  }

  const name = reportName(lab);
  await buildDocx(lab, blocks, join(dir, `${name}.docx`));
  buildPdf(lab, blocks, join(dir, "report.html"), join(dir, `${name}.pdf`));
  console.log(`ЛР${lab.number}: ${lab.dir}/report/${name}.docx, .pdf`);
}
