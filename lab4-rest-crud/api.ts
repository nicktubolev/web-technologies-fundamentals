import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { contractInputSchema } from "./contract.ts";
import * as contracts from "./db.ts";

const idSchema = z.coerce.number().int().positive();

function parseId(req: Request, res: Response): number | undefined {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ error: "id має бути додатним цілим числом" });
    return undefined;
  }
  return id.data;
}

function parseBody(req: Request, res: Response) {
  const body = contractInputSchema.safeParse(req.body);
  if (!body.success) {
    const fields = Object.fromEntries(body.error.issues.map((issue) => [issue.path.join("."), issue.message]));
    res.status(400).json({ error: "Помилка валідації", fields });
    return undefined;
  }
  return body.data;
}

function notFound(res: Response, id: number) {
  res.status(404).json({ error: `Договір з id=${id} не знайдено` });
}

export const api = Router();

api.get("/contracts", (_req, res) => {
  res.json(contracts.listContracts());
});

api.get("/contracts/:id", (req, res) => {
  const id = parseId(req, res);
  if (id === undefined) return;

  const contract = contracts.getContract(id);
  if (!contract) return notFound(res, id);
  res.json(contract);
});

api.post("/contracts", (req, res) => {
  const input = parseBody(req, res);
  if (!input) return;
  res.status(201).json(contracts.createContract(input));
});

api.put("/contracts/:id", (req, res) => {
  const id = parseId(req, res);
  if (id === undefined) return;
  const input = parseBody(req, res);
  if (!input) return;

  const contract = contracts.updateContract(id, input);
  if (!contract) return notFound(res, id);
  res.json(contract);
});

api.delete("/contracts/:id", (req, res) => {
  const id = parseId(req, res);
  if (id === undefined) return;

  const contract = contracts.deleteContract(id);
  if (!contract) return notFound(res, id);
  res.json(contract);
});
