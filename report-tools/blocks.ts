import { readFileSync } from "node:fs";
import { join } from "node:path";

export const ROOT = new URL("..", import.meta.url).pathname;

export type Block =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "bullets"; items: readonly string[] }
  | { kind: "numbered"; items: readonly string[] }
  | { kind: "code"; caption: string; code: string }
  | { kind: "figure"; image: string; caption: string }
  | { kind: "placeholder"; text: string; caption: string }
  | { kind: "table"; caption: string; headers: readonly string[]; rows: readonly (readonly string[])[]; widths: readonly number[] };

export type LabReport = {
  number: number;
  dir: string;
  topic: string;
  blocks: readonly Block[];
};

export const h = (text: string): Block => ({ kind: "heading", text });
export const p = (text: string): Block => ({ kind: "paragraph", text });
export const bullets = (...items: string[]): Block => ({ kind: "bullets", items });
export const numbered = (...items: string[]): Block => ({ kind: "numbered", items });
export const fig = (image: string, caption: string): Block => ({ kind: "figure", image, caption });
export const placeholder = (text: string, caption: string): Block => ({ kind: "placeholder", text, caption });

const indentOf = (line: string) => /^\s*/.exec(line)?.[0].length ?? 0;
const isLeadIn = (line: string) => /^\s*(@|\/\/|#|\/\*\*|\*)/.test(line);

/**
 * Cuts a block of code out of a source file: the line containing `marker`, the decorators and
 * comments right above it, and every following line until the code returns to the marker's indent.
 * A closing `}` / `)` at that indent belongs to the block.
 */
export function extract(file: string, marker: string): string {
  const lines = readFileSync(join(ROOT, file), "utf8").split("\n");
  const start = lines.findIndex((line) => line.includes(marker));
  if (start < 0) throw new Error(`«${marker}» not found in ${file}`);

  let from = start;
  while (from > 0 && isLeadIn(lines[from - 1]!)) from -= 1;

  const indent = indentOf(lines[start]!);
  let end = start + 1;
  while (end < lines.length) {
    const line = lines[end]!;
    if (line.trim() !== "" && indentOf(line) <= indent) {
      if (/^\s*[}\]),]/.test(line)) end += 1;
      break;
    }
    end += 1;
  }

  const block = lines.slice(from, end);
  while (block.at(-1)?.trim() === "") block.pop();
  return block.map((line) => line.slice(indent)).join("\n");
}

export function listing(caption: string, file: string, ...markers: string[]): Block {
  return { kind: "code", caption, code: markers.map((marker) => extract(file, marker)).join("\n\n") };
}

export function wholeFile(caption: string, file: string): Block {
  return { kind: "code", caption, code: readFileSync(join(ROOT, file), "utf8").trimEnd() };
}
