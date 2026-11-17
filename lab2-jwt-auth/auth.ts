import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import type { Role, User } from "./db.ts";

const STUDENT = { name: "Туболев М. Р.", group: "ІП-34", variant: 16 } as const;
export const TOKEN_TTL_SECONDS = 60 + STUDENT.variant;

const SECRET = process.env.JWT_SECRET ?? "dev-only-secret-change-me";

export type TokenPayload = {
  sub: string;
  username: string;
  role: Role;
  student: typeof STUDENT.name;
  group: typeof STUDENT.group;
  variant: typeof STUDENT.variant;
};

declare global {
  namespace Express {
    interface Request {
      auth?: TokenPayload & jwt.JwtPayload;
    }
  }
}

export function signToken(user: User): string {
  const payload: TokenPayload = {
    sub: String(user.id),
    username: user.username,
    role: user.role,
    student: STUDENT.name,
    group: STUDENT.group,
    variant: STUDENT.variant,
  };
  return jwt.sign(payload, SECRET, { algorithm: "HS256", expiresIn: TOKEN_TTL_SECONDS });
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
  if (scheme !== "Bearer" || !token) {
    res.status(401).json({ error: "Немає токена. Додайте заголовок Authorization: Bearer <token>" });
    return;
  }

  try {
    req.auth = jwt.verify(token, SECRET, { algorithms: ["HS256"] }) as TokenPayload & jwt.JwtPayload;
    next();
  } catch (error) {
    const expired = error instanceof jwt.TokenExpiredError;
    const message = expired ? "Термін дії токена минув, увійдіть знову" : "Недійсний токен";
    res.status(401).json({ error: message });
  }
}

export function requireRole(...allowed: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const permitted = req.auth !== undefined && allowed.includes(req.auth.role);
    if (!permitted) {
      res.status(403).json({ error: `Доступ лише для ролей: ${allowed.join(", ")}` });
      return;
    }
    next();
  };
}
