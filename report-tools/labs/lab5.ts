import { fig, h, listing, numbered, p, type LabReport } from "../blocks.ts";

const MAIN = "lab5-fastapi/main.py";

export const lab5: LabReport = {
  number: 5,
  dir: "lab5-fastapi",
  topic: "Створення власного API на Python (FastAPI)",
  blocks: [
    h("1. Мета та завдання"),
    p("Мета роботи: навчитися створювати веб-API на Python за допомогою фреймворку FastAPI."),
    p(
      "Завдання: створити веб-додаток на FastAPI, який працює з інформацією згідно з варіантом 16 — база даних про " +
        "договори: назва фірми-клієнта, вид договору, термін дії. Реалізувати виведення всіх записів, одного запису за id, " +
        "додавання, редагування та видалення.",
    ),

    h("2. Теоретичні відомості"),
    p(
      "FastAPI — ASGI-фреймворк, що працює поверх Starlette. Маршрути задаються декораторами app.get, app.post, app.put, " +
        "app.delete. Типи параметрів і тіла запиту описуються анотаціями Python і моделями Pydantic: FastAPI за ними " +
        "перевіряє вхідні дані (помилка — код 422), серіалізує відповідь у JSON і автоматично будує специфікацію OpenAPI " +
        "з інтерактивною документацією Swagger UI на /docs. Застосунок запускається ASGI-сервером uvicorn.",
    ),

    h("3. Хід роботи"),
    numbered(
      "Створено віртуальне середовище Python і встановлено fastapi[standard] (разом з uvicorn).",
      "Модуль db.py створює SQLite-таблицю contracts (id, client_company, contract_type, start_date, end_date), заповнює її сімома записами і містить функції CRUD на стандартному модулі sqlite3.",
      "Описано Pydantic-моделі: ContractIn (вхідні дані) і Contract (з id). Вид договору — перелік ContractType, дати — тип date, валідатор check_period перевіряє, що кінець не раніше початку.",
      "Реалізовано маршрути GET /api/contracts, GET/PUT/DELETE /api/contracts/{id}, POST /api/contracts; відсутній запис дає 404.",
      "Кореневий маршрут / повертає HTML через HTMLResponse, як у прикладі з методички.",
      "Застосунок запущено командою uvicorn main:app --reload і перевірено через Swagger UI та curl.",
    ),
    listing("Pydantic-моделі з валідацією", MAIN, "class ContractType(StrEnum)", "class ContractIn(BaseModel)", "class Contract(ContractIn)"),
    listing("CRUD-маршрути FastAPI", MAIN, "def list_contracts(", "def get_contract(", "def create_contract(", "def update_contract(", "def delete_contract("),
    listing("Оновлення запису в базі даних", "lab5-fastapi/db.py", "def update_contract("),

    h("4. Результати роботи"),
    fig("01-swagger.png", "Автоматично згенерована документація Swagger UI (/docs)"),
    fig("02-swagger-get.png", "Виведення договору з id = 3 через Swagger UI"),
    p(
      "На рисунку 3 наведено виконання всіх операцій через curl: HTML-відповідь кореневого маршруту, виведення всіх " +
        "договорів і договору з id = 3, додавання (201), редагування, видалення, повторний запит до видаленого запису (404) " +
        "та спроба додати договір з невідомим видом і датою закінчення раніше початку (422 з описом обох помилок).",
    ),
    fig("03-api.png", "Виведення, додавання, редагування та видалення через API"),

    h("5. Висновки"),
    p(
      "Створено API бази даних договорів на FastAPI. Порівняно з Express (лабораторна робота №4) FastAPI отримує " +
        "валідацію і документацію безпосередньо з анотацій типів: модель Pydantic одночасно перевіряє вхідні дані, " +
        "описує формат відповіді та формує схему в Swagger UI. Завдяки цьому код маршрутів містить лише бізнес-логіку, " +
        "а будь-яка зміна моделі автоматично відображається в документації.",
    ),
  ],
};
