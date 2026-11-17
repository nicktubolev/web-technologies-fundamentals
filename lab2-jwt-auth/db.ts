import { DatabaseSync } from "node:sqlite";
import bcrypt from "bcryptjs";

export const ROLES = ["user", "admin"] as const;
export type Role = (typeof ROLES)[number];

export type User = {
  id: number;
  username: string;
  role: Role;
  createdAt: string;
};

type UserRow = User & { passwordHash: string };

const db = new DatabaseSync(new URL("./users.db", import.meta.url).pathname);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    username     TEXT NOT NULL UNIQUE,
    passwordHash TEXT NOT NULL,
    role         TEXT NOT NULL CHECK (role IN (${ROLES.map((r) => `'${r}'`).join(", ")})),
    createdAt    TEXT NOT NULL DEFAULT (datetime('now'))
  )
`);

const SALT_ROUNDS = 10;

function toUser({ passwordHash: _, ...user }: UserRow): User {
  return user;
}

export function findByUsername(username: string): UserRow | undefined {
  return db.prepare("SELECT * FROM users WHERE username = ?").get(username) as UserRow | undefined;
}

export function findById(id: number): User | undefined {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow | undefined;
  if (!row) return undefined;
  return toUser(row);
}

export function listUsers(): User[] {
  const rows = db.prepare("SELECT * FROM users ORDER BY id").all() as UserRow[];
  return rows.map(toUser);
}

export async function createUser(username: string, password: string, role: Role = "user"): Promise<User> {
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const { lastInsertRowid } = db
    .prepare("INSERT INTO users (username, passwordHash, role) VALUES (?, ?, ?)")
    .run(username, passwordHash, role);
  return findById(Number(lastInsertRowid))!;
}

export async function checkPassword(user: UserRow, password: string): Promise<boolean> {
  return bcrypt.compare(password, user.passwordHash);
}

export function setRole(id: number, role: Role): User | undefined {
  db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, id);
  return findById(id);
}

export function deleteUser(id: number): boolean {
  const { changes } = db.prepare("DELETE FROM users WHERE id = ?").run(id);
  return changes > 0;
}

export async function seedAdmin(username: string, password: string) {
  if (findByUsername(username)) return;
  await createUser(username, password, "admin");
  console.log(`Створено адміністратора ${username}`);
}
