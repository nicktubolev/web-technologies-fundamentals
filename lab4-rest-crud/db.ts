import { DatabaseSync } from "node:sqlite";
import { CONTRACT_TYPES, type Contract, type ContractInput } from "./contract.ts";

const db = new DatabaseSync(new URL("./contracts.db", import.meta.url).pathname);

db.exec(`
  CREATE TABLE IF NOT EXISTS contracts (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    clientCompany TEXT NOT NULL,
    contractType  TEXT NOT NULL CHECK (contractType IN (${CONTRACT_TYPES.map((t) => `'${t}'`).join(", ")})),
    startDate     TEXT NOT NULL,
    endDate       TEXT NOT NULL CHECK (endDate >= startDate),
    createdAt     TEXT NOT NULL DEFAULT (datetime('now')),
    updatedAt     TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

const SEED: ContractInput[] = [
  { clientCompany: "ТОВ «Нова Пошта»", contractType: "Надання послуг", startDate: "2025-01-01", endDate: "2026-12-31" },
  { clientCompany: "ПрАТ «Київстар»", contractType: "Ліцензійний", startDate: "2024-06-01", endDate: "2027-05-31" },
  { clientCompany: "ТОВ «Сільпо-Фуд»", contractType: "Постачання", startDate: "2026-03-01", endDate: "2027-02-28" },
  { clientCompany: "ТОВ «Епіцентр К»", contractType: "Купівлі-продажу", startDate: "2025-09-15", endDate: "2026-09-14" },
  { clientCompany: "ФОП Коваленко О. В.", contractType: "Оренди", startDate: "2026-01-10", endDate: "2028-01-09" },
  { clientCompany: "ТОВ «Будівельна група Альфа»", contractType: "Підряду", startDate: "2026-04-01", endDate: "2026-11-30" },
  { clientCompany: "АТ «Укрзалізниця»", contractType: "Постачання", startDate: "2023-02-01", endDate: "2025-01-31" },
];

export function listContracts(): Contract[] {
  return db.prepare("SELECT * FROM contracts ORDER BY id").all() as Contract[];
}

export function getContract(id: number): Contract | undefined {
  return db.prepare("SELECT * FROM contracts WHERE id = ?").get(id) as Contract | undefined;
}

export function createContract(input: ContractInput): Contract {
  const { lastInsertRowid } = db
    .prepare("INSERT INTO contracts (clientCompany, contractType, startDate, endDate) VALUES (?, ?, ?, ?)")
    .run(input.clientCompany, input.contractType, input.startDate, input.endDate);
  return getContract(Number(lastInsertRowid))!;
}

export function updateContract(id: number, input: ContractInput): Contract | undefined {
  const { changes } = db
    .prepare(
      "UPDATE contracts SET clientCompany = ?, contractType = ?, startDate = ?, endDate = ?, updatedAt = datetime('now') WHERE id = ?",
    )
    .run(input.clientCompany, input.contractType, input.startDate, input.endDate, id);
  if (changes === 0) return undefined;
  return getContract(id);
}

export function deleteContract(id: number): Contract | undefined {
  const contract = getContract(id);
  if (!contract) return undefined;
  db.prepare("DELETE FROM contracts WHERE id = ?").run(id);
  return contract;
}

const { count } = db.prepare("SELECT COUNT(*) AS count FROM contracts").get() as { count: number };
if (count === 0) SEED.forEach(createContract);
