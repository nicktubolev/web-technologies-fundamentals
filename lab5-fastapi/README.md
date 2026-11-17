# ЛР5. Власний API на Python (FastAPI)

API бази даних договорів (варіант 16): назва фірми-клієнта, вид договору, термін дії. Дані в SQLite (`contracts.db`), створюється з 7 записами при старті.

| Файл | Роль |
|---|---|
| [main.py](main.py) | FastAPI-застосунок: Pydantic-моделі з валідацією, маршрути CRUD |
| [db.py](db.py) | Таблиця `contracts` і SQL-запити (`sqlite3` зі стандартної бібліотеки) |

| Метод | Шлях | Відповідь |
|---|---|---|
| GET | `/api/contracts` | 200 |
| GET | `/api/contracts/{id}` | 200 / 404 |
| POST | `/api/contracts` | 201 / 422 |
| PUT | `/api/contracts/{id}` | 200 / 404 / 422 |
| DELETE | `/api/contracts/{id}` | 200 (видалений запис) / 404 |

Валідацію робить Pydantic: довжина назви, `ContractType` (enum видів договору), формат дат, `check_period` (кінець не раніше початку), `id > 0`. Помилки — `422` з поясненням, якого поля стосуються.

## Запуск

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
```

```bash
.venv/bin/uvicorn main:app --reload
```

## Що показати на захисті

Усе зручно показувати у Swagger UI: http://127.0.0.1:8000/docs (кнопка **Try it out**).

1. `/` — HTML-відповідь «Hello KPI!» (`HTMLResponse`, як у методичці).
2. GET `/api/contracts` — усі записи; GET `/api/contracts/3` — запис з id=3.
3. POST — додавання (тіло-приклад уже підставлене в Swagger).
4. PUT `/api/contracts/8` — редагування.
5. DELETE `/api/contracts/8` → повторний GET дає 404.
6. Помилка валідації: POST з `end_date` раніше `start_date` або невідомим `contract_type` → 422.
7. `/redoc` — та сама специфікація OpenAPI в іншому вигляді; `/openapi.json` — сама специфікація, яку FastAPI згенерував з анотацій типів.
