import express from "express";
import { z } from "zod";
import { authenticate, requireRole, signToken, TOKEN_TTL_SECONDS } from "./auth.ts";
import * as users from "./db.ts";

const PORT = Number(process.env.PORT ?? 3000);

const credentialsSchema = z.object({
  username: z.string().trim().min(3, "Логін: щонайменше 3 символи").max(32),
  password: z.string().min(6, "Пароль: щонайменше 6 символів").max(72),
});

const roleSchema = z.object({ role: z.enum(users.ROLES) });
const idSchema = z.coerce.number().int().positive();

const app = express();
app.use(express.json());
app.use(express.static(new URL("./public", import.meta.url).pathname));

app.post("/api/register", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues.map((i) => i.message).join("; ") });
    return;
  }

  const { username, password } = parsed.data;
  if (users.findByUsername(username)) {
    res.status(409).json({ error: "Користувач з таким логіном уже існує" });
    return;
  }

  const user = await users.createUser(username, password);
  res.status(201).json({ user });
});

app.post("/api/login", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  const row = parsed.success ? users.findByUsername(parsed.data.username) : undefined;
  const valid = row !== undefined && parsed.success && (await users.checkPassword(row, parsed.data.password));
  if (!valid) {
    res.status(401).json({ error: "Невірний логін або пароль" });
    return;
  }

  const user = users.findById(row.id)!;
  res.json({ token: signToken(user), expiresIn: TOKEN_TTL_SECONDS, user });
});

app.get("/api/profile", authenticate, (req, res) => {
  res.json({ message: `Вітаю, ${req.auth!.username}! Токен валідний.`, payload: req.auth });
});

app.get("/api/user/notes", authenticate, requireRole("user", "admin"), (req, res) => {
  res.json({ message: `Дія користувача: ${req.auth!.username} переглядає свої нотатки`, notes: ["Захистити ЛР2", "Підготувати звіт"] });
});

app.get("/api/admin/users", authenticate, requireRole("admin"), (_req, res) => {
  res.json({ users: users.listUsers() });
});

app.patch("/api/admin/users/:id/role", authenticate, requireRole("admin"), (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  const body = roleSchema.safeParse(req.body);
  if (!id.success || !body.success) {
    res.status(400).json({ error: "Некоректний id або роль" });
    return;
  }

  const user = users.setRole(id.data, body.data.role);
  if (!user) {
    res.status(404).json({ error: "Користувача не знайдено" });
    return;
  }
  res.json({ user });
});

app.delete("/api/admin/users/:id", authenticate, requireRole("admin"), (req, res) => {
  const id = idSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ error: "Некоректний id" });
    return;
  }
  if (String(id.data) === req.auth!.sub) {
    res.status(400).json({ error: "Адміністратор не може видалити себе" });
    return;
  }

  const deleted = users.deleteUser(id.data);
  if (!deleted) {
    res.status(404).json({ error: "Користувача не знайдено" });
    return;
  }
  res.status(204).end();
});

await users.seedAdmin("admin", process.env.ADMIN_PASSWORD ?? "admin123");

app.listen(PORT, () => {
  console.log(`JWT auth: http://localhost:${PORT} (exp = ${TOKEN_TTL_SECONDS} с)`);
});
