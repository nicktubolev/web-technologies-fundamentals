import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).with_name("contracts.db")

SEED = [
    ("ТОВ «Нова Пошта»", "Надання послуг", "2025-01-01", "2026-12-31"),
    ("ПрАТ «Київстар»", "Ліцензійний", "2024-06-01", "2027-05-31"),
    ("ТОВ «Сільпо-Фуд»", "Постачання", "2026-03-01", "2027-02-28"),
    ("ТОВ «Епіцентр К»", "Купівлі-продажу", "2025-09-15", "2026-09-14"),
    ("ФОП Коваленко О. В.", "Оренди", "2026-01-10", "2028-01-09"),
    ("ТОВ «Будівельна група Альфа»", "Підряду", "2026-04-01", "2026-11-30"),
    ("АТ «Укрзалізниця»", "Постачання", "2023-02-01", "2025-01-31"),
]


def connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db() -> None:
    with connect() as connection:
        connection.execute(
            """
            CREATE TABLE IF NOT EXISTS contracts (
                id             INTEGER PRIMARY KEY AUTOINCREMENT,
                client_company TEXT NOT NULL,
                contract_type  TEXT NOT NULL,
                start_date     TEXT NOT NULL,
                end_date       TEXT NOT NULL CHECK (end_date >= start_date)
            )
            """
        )
        (count,) = connection.execute("SELECT COUNT(*) FROM contracts").fetchone()
        if count == 0:
            connection.executemany(
                "INSERT INTO contracts (client_company, contract_type, start_date, end_date) VALUES (?, ?, ?, ?)",
                SEED,
            )


def list_contracts() -> list[dict]:
    with connect() as connection:
        return [dict(row) for row in connection.execute("SELECT * FROM contracts ORDER BY id")]


def get_contract(contract_id: int) -> dict | None:
    with connect() as connection:
        row = connection.execute("SELECT * FROM contracts WHERE id = ?", (contract_id,)).fetchone()
        return dict(row) if row else None


def create_contract(data: dict) -> dict:
    with connect() as connection:
        cursor = connection.execute(
            "INSERT INTO contracts (client_company, contract_type, start_date, end_date)"
            " VALUES (:client_company, :contract_type, :start_date, :end_date)",
            data,
        )
        contract_id = cursor.lastrowid
    return get_contract(contract_id)


def update_contract(contract_id: int, data: dict) -> dict | None:
    with connect() as connection:
        cursor = connection.execute(
            "UPDATE contracts SET client_company = :client_company, contract_type = :contract_type,"
            " start_date = :start_date, end_date = :end_date WHERE id = :id",
            {**data, "id": contract_id},
        )
        updated = cursor.rowcount > 0
    return get_contract(contract_id) if updated else None


def delete_contract(contract_id: int) -> dict | None:
    contract = get_contract(contract_id)
    if contract is None:
        return None
    with connect() as connection:
        connection.execute("DELETE FROM contracts WHERE id = ?", (contract_id,))
    return contract
