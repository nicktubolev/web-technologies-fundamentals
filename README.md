# Основи WEB технологій — лабораторні

Студент: **Туболев М. Р.**, група **ІП-34**, **варіант 16**.

Варіант 16 (Додаток 1): база даних про договори — назва фірми-клієнта, вид договору, термін дії.

| ЛР | Тема | Стек | Папка |
|----|------|------|-------|
| 1 | WebSocket, чат на Socket.IO | Node.js, Express, Socket.IO | [lab1-socket-chat](lab1-socket-chat) |
| 2 | Реєстрація та авторизація з JWT, ролі | Node.js, Express, bcrypt, jsonwebtoken, SQLite | [lab2-jwt-auth](lab2-jwt-auth) |
| 3 | Telegram-бот з меню та AI | Python, python-telegram-bot, Groq | [lab3-telegram-bot](lab3-telegram-bot) |
| 4 | REST API, CRUD у БД | Node.js, Express, EJS, SQLite, zod | [lab4-rest-crud](lab4-rest-crud) |
| 5 | Власний API на FastAPI | Python, FastAPI, SQLite | [lab5-fastapi](lab5-fastapi) |
| 6 | LM Studio, MCP-сервер і Tools для БД | Python, MCP SDK, SQLite | [lab6-mcp-server](lab6-mcp-server) |

Константи варіанта: інтервал автоповідомлення в чаті `10 + 16 = 26 с`, час життя JWT `60 + 16 = 76 с`.

Кожна папка самодостатня: свій `README.md` з запуском і тим, що показувати на захисті.

Вимоги: Node.js ≥ 23.6 (запускає `.ts` без збірки), bun (лише як пакетний менеджер), Python ≥ 3.11.

## Звіти

Кожна ЛР має `report/Звіт_ЛРN_Web_Туболев.docx` і `.pdf` (А4, Times New Roman 14). Лістинги в звітах вирізаються прямо з коду, скріншоти знімаються з реально запущених застосунків.

У звітах ЛР3 (Telegram) і ЛР6 (LM Studio) є пунктирні рамки «Вставити скріншот …»: ці екрани можна зняти лише після деплою бота і в LM Studio.

Перегенерувати (папка `report-tools`, потрібен Google Chrome):

```bash
cd report-tools && bun install
```

```bash
bun run shots && bun run report
```

`bun run shots 4` / `bun run report 4` — лише для однієї ЛР.
