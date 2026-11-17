import express, { type ErrorRequestHandler } from "express";
import { api } from "./api.ts";
import { CONTRACT_TYPES, isActive } from "./contract.ts";
import * as contracts from "./db.ts";

const PORT = Number(process.env.PORT ?? 3000);
const STUDENT = { name: "Туболев М. Р.", group: "ІП-34", variant: 16 } as const;

const app = express();
app.set("view engine", "ejs");
app.set("views", new URL("./views", import.meta.url).pathname);
app.locals.student = STUDENT;
app.locals.contractTypes = CONTRACT_TYPES;
app.locals.isActive = isActive;

app.use(express.json());
app.use(express.static(new URL("./public", import.meta.url).pathname));
app.use("/api", api);

app.get("/", (_req, res) => {
  const all = contracts.listContracts();
  res.render("index", { title: "Головна", total: all.length, active: all.filter((c) => isActive(c)).length });
});

app.get("/contracts", (_req, res) => {
  res.render("contracts", { title: "Договори", contracts: contracts.listContracts() });
});

app.get("/add-contract", (_req, res) => {
  res.render("form", { title: "Додавання договору", contract: undefined });
});

app.get("/edit/:id", (req, res) => {
  const contract = contracts.getContract(Number(req.params.id));
  if (!contract) {
    res.status(404).render("error", { title: "Не знайдено", message: `Договір з id=${req.params.id} не знайдено` });
    return;
  }
  res.render("form", { title: "Редагування договору", contract });
});

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Маршрут не знайдено" });
});

app.use((_req, res) => {
  res.status(404).render("error", { title: "404", message: "Сторінку не знайдено" });
});

const handleError: ErrorRequestHandler = (error, req, res, _next) => {
  console.error(error);
  const isBadJson = error instanceof SyntaxError && "body" in error;
  const status = isBadJson ? 400 : 500;
  const message = isBadJson ? "Некоректний JSON у тілі запиту" : "Внутрішня помилка сервера";
  if (req.path.startsWith("/api")) {
    res.status(status).json({ error: message });
    return;
  }
  res.status(status).render("error", { title: String(status), message });
};
app.use(handleError);

app.listen(PORT, () => {
  console.log(`CRUD: http://localhost:${PORT}`);
});
