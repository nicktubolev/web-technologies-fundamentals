# ЛР2. Реєстрація та авторизація з JWT

- **Реєстрація**: `POST /api/register`. Пароль зберігається лише як bcrypt-хеш (`passwordHash` у SQLite `users.db`).
- **Вхід**: `POST /api/login` повертає JWT (HS256). У payload: `student: "Туболев М. Р."`, `group: "ІП-34"`, `variant: 16`, а також `sub`, `username`, `role`. Термін дії `exp = iat + 76 с` (60 + N).
- **Авторизація**: клієнт шле `Authorization: Bearer <token>`, middleware `authenticate` ([auth.ts](auth.ts)) верифікує підпис і `exp`; інакше `401`.
- **Ролі** `user` і `admin`: `requireRole` повертає `403`, якщо роль не та.

| Метод | Шлях | Доступ |
|---|---|---|
| POST | `/api/register` | усі |
| POST | `/api/login` | усі |
| GET | `/api/profile` | будь-який валідний токен |
| GET | `/api/user/notes` | `user`, `admin` |
| GET | `/api/admin/users` | `admin` |
| PATCH | `/api/admin/users/:id/role` | `admin` |
| DELETE | `/api/admin/users/:id` | `admin` |

## Запуск

```bash
bun install
```

```bash
bun run start
```

http://localhost:3000. При першому старті створюється адміністратор `admin` / `admin123` (пароль можна задати змінною `ADMIN_PASSWORD`).

## Що показати на захисті

1. Зареєструвати користувача, показати в БД, що пароль — хеш:
   ```bash
   sqlite3 users.db "SELECT id, username, passwordHash, role FROM users"
   ```
2. Увійти: сторінка розкладає токен на header / payload / signature, видно ПІБ, групу, варіант і зворотний відлік 76 с.
3. «Профіль» і «Дія user» → 200. «Дія admin» під звичайним користувачем → 403.
4. Увійти як `admin` → панель адміністратора: список, зміна ролі, видалення.
5. Почекати 76 с → будь-який запит дає 401 «Термін дії токена минув».
6. Те саме через curl:
   ```bash
   TOKEN=$(curl -s localhost:3000/api/login -H 'Content-Type: application/json' -d '{"username":"admin","password":"admin123"}' | jq -r .token)
   ```
   ```bash
   curl -s localhost:3000/api/admin/users -H "Authorization: Bearer $TOKEN"
   ```
7. Вставити токен на jwt.io: payload читається без секрету (JWT підписаний, а не зашифрований), але підпис не збігається без `JWT_SECRET`.
