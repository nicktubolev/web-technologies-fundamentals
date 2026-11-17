import os
import sqlite3
from datetime import date
from pathlib import Path
from typing import Literal

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

# Same schema as the lab 5 database, so CONTRACTS_DB can point at ../lab5-fastapi/contracts.db.
DB_PATH = Path(os.getenv("CONTRACTS_DB", Path(__file__).with_name("contracts.db")))

CONTRACT_TYPES = ("Постачання", "Купівлі-продажу", "Оренди", "Підряду", "Надання послуг", "Ліцензійний")
ContractType = Literal["Постачання", "Купівлі-продажу", "Оренди", "Підряду", "Надання послуг", "Ліцензійний"]
SortField = Literal["id", "client_company", "contract_type", "start_date", "end_date"]

SEED = [
    ("ТОВ «Нова Пошта»", "Надання послуг", "2025-01-01", "2026-12-31"),
    ("ПрАТ «Київстар»", "Ліцензійний", "2024-06-01", "2027-05-31"),
    ("ТОВ «Сільпо-Фуд»", "Постачання", "2026-03-01", "2027-02-28"),
    ("ТОВ «Епіцентр К»", "Купівлі-продажу", "2025-09-15", "2026-09-14"),
    ("ФОП Коваленко О. В.", "Оренди", "2026-01-10", "2028-01-09"),
    ("ТОВ «Будівельна група Альфа»", "Підряду", "2026-04-01", "2026-11-30"),
    ("АТ «Укрзалізниця»", "Постачання", "2023-02-01", "2025-01-31"),
]

mcp = MCPServer(
    "contracts-db",
    instructions=(
        "Сервер бази даних договорів (варіант 16, Туболев М. Р., ІП-34). "
        "Таблиця contracts: id, client_company (назва фірми-клієнта), contract_type (вид договору), "
        "start_date і end_date (термін дії, РРРР-ММ-ДД). Відповідай користувачу українською."
    ),
)


def connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    # SQLite LIKE ignores case only for ASCII; casefold handles Cyrillic.
    connection.create_function("casefold", 1, lambda value: value.casefold(), deterministic=True)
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


def query(sql: str, params: tuple | dict = ()) -> list[dict]:
    with connect() as connection:
        return [dict(row) for row in connection.execute(sql, params)]


def find(contract_id: int) -> dict | None:
    rows = query("SELECT * FROM contracts WHERE id = ?", (contract_id,))
    return rows[0] if rows else None


@mcp.tool()
def get_table_info() -> dict:
    """Describe the contracts table: columns, allowed contract types and number of rows."""
    (row,) = query("SELECT COUNT(*) AS total FROM contracts")
    return {
        "table": "contracts",
        "columns": {
            "id": "integer, primary key",
            "client_company": "назва фірми-клієнта",
            "contract_type": "вид договору",
            "start_date": "початок терміну дії, YYYY-MM-DD",
            "end_date": "кінець терміну дії, YYYY-MM-DD",
        },
        "contract_types": list(CONTRACT_TYPES),
        "total_rows": row["total"],
    }


@mcp.tool()
def list_contracts() -> list[dict]:
    """Return all contracts from the database."""
    return query("SELECT * FROM contracts ORDER BY id")


@mcp.tool()
def get_contract(contract_id: int) -> dict:
    """Return one contract by its id.

    Args:
        contract_id: Contract id
    """
    contract = find(contract_id)
    if contract is None:
        raise ToolError(f"Договір з id={contract_id} не знайдено")
    return contract


@mcp.tool()
def sort_contracts(field: SortField = "id", descending: bool = False, limit: int | None = None) -> list[dict]:
    """Return contracts sorted by a column.

    Args:
        field: Column to sort by: id, client_company, contract_type, start_date or end_date
        descending: True for descending order (Z-A, newest first)
        limit: Return only the first N rows
    """
    # field is restricted to SortField, so it is safe to put into ORDER BY.
    direction = "DESC" if descending else "ASC"
    sql = f"SELECT * FROM contracts ORDER BY {field} {direction}, id"
    if limit is not None:
        return query(sql + " LIMIT ?", (limit,))
    return query(sql)


@mcp.tool()
def search_contracts(
    company: str | None = None,
    contract_type: ContractType | None = None,
    active_on: date | None = None,
    expires_before: date | None = None,
) -> list[dict]:
    """Search contracts. All filters are optional and combined with AND.

    Args:
        company: Part of the client company name, case-insensitive (e.g. "Київстар")
        contract_type: Exact contract type
        active_on: Only contracts valid on this date (start_date <= date <= end_date)
        expires_before: Only contracts whose end_date is before this date
    """
    conditions = []
    params: dict = {}
    if company:
        conditions.append("casefold(client_company) LIKE :company")
        params["company"] = f"%{company.casefold()}%"
    if contract_type:
        conditions.append("contract_type = :contract_type")
        params["contract_type"] = contract_type
    if active_on:
        conditions.append("start_date <= :active_on AND end_date >= :active_on")
        params["active_on"] = active_on.isoformat()
    if expires_before:
        conditions.append("end_date < :expires_before")
        params["expires_before"] = expires_before.isoformat()

    where = f"WHERE {' AND '.join(conditions)}" if conditions else ""
    return query(f"SELECT * FROM contracts {where} ORDER BY id", params)


@mcp.tool()
def add_contract(client_company: str, contract_type: ContractType, start_date: date, end_date: date) -> dict:
    """Add a new contract.

    Args:
        client_company: Client company name
        contract_type: Contract type
        start_date: Start of validity, YYYY-MM-DD
        end_date: End of validity, YYYY-MM-DD, not earlier than start_date
    """
    if end_date < start_date:
        raise ToolError("Дата закінчення не може бути раніше дати початку")
    with connect() as connection:
        cursor = connection.execute(
            "INSERT INTO contracts (client_company, contract_type, start_date, end_date) VALUES (?, ?, ?, ?)",
            (client_company.strip(), contract_type, start_date.isoformat(), end_date.isoformat()),
        )
        contract_id = cursor.lastrowid
    return find(contract_id)


@mcp.tool()
def delete_contract(contract_id: int) -> dict:
    """Delete a contract by id and return the deleted row.

    Args:
        contract_id: Contract id
    """
    contract = get_contract(contract_id)
    with connect() as connection:
        connection.execute("DELETE FROM contracts WHERE id = ?", (contract_id,))
    return contract


if __name__ == "__main__":
    init_db()
    mcp.run(transport="stdio")
