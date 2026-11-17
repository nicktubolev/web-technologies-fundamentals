from contextlib import asynccontextmanager
from datetime import date
from enum import StrEnum
from typing import Annotated, Self

from fastapi import FastAPI, HTTPException, Path, status
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, Field, model_validator

import db

STUDENT = {"name": "Туболев М. Р.", "group": "ІП-34", "variant": 16}


class ContractType(StrEnum):
    SUPPLY = "Постачання"
    SALE = "Купівлі-продажу"
    LEASE = "Оренди"
    WORK = "Підряду"
    SERVICES = "Надання послуг"
    LICENSE = "Ліцензійний"


class ContractIn(BaseModel):
    client_company: str = Field(min_length=2, max_length=120, description="Назва фірми-клієнта", examples=["ТОВ «Ромашка»"])
    contract_type: ContractType = Field(description="Вид договору")
    start_date: date = Field(description="Початок терміну дії")
    end_date: date = Field(description="Кінець терміну дії")

    @model_validator(mode="after")
    def check_period(self) -> Self:
        if self.end_date < self.start_date:
            raise ValueError("Дата закінчення не може бути раніше дати початку")
        return self


class Contract(ContractIn):
    id: int


ContractId = Annotated[int, Path(gt=0, description="id договору")]


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init_db()
    yield


app = FastAPI(
    title="Договори — ЛР5",
    description=f"API бази даних договорів. {STUDENT['name']}, {STUDENT['group']}, варіант {STUDENT['variant']}",
    lifespan=lifespan,
)


def not_found(contract_id: int) -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, f"Договір з id={contract_id} не знайдено")


@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def root():
    return f"""
    <h2>Hello KPI! API договорів (FastAPI)</h2>
    <p>{STUDENT['name']}, {STUDENT['group']}, варіант {STUDENT['variant']}</p>
    <ul>
      <li><a href="/docs">Swagger UI — /docs</a></li>
      <li><a href="/api/contracts">Усі договори — /api/contracts</a></li>
      <li><a href="/api/contracts/3">Договір з id=3 — /api/contracts/3</a></li>
    </ul>
    """


@app.get("/api/contracts", response_model=list[Contract], summary="Усі договори")
def list_contracts():
    return db.list_contracts()


@app.get("/api/contracts/{contract_id}", response_model=Contract, summary="Один договір")
def get_contract(contract_id: ContractId):
    contract = db.get_contract(contract_id)
    if contract is None:
        raise not_found(contract_id)
    return contract


@app.post("/api/contracts", response_model=Contract, status_code=status.HTTP_201_CREATED, summary="Додати договір")
def create_contract(body: ContractIn):
    return db.create_contract(body.model_dump(mode="json"))


@app.put("/api/contracts/{contract_id}", response_model=Contract, summary="Редагувати договір")
def update_contract(contract_id: ContractId, body: ContractIn):
    contract = db.update_contract(contract_id, body.model_dump(mode="json"))
    if contract is None:
        raise not_found(contract_id)
    return contract


@app.delete("/api/contracts/{contract_id}", response_model=Contract, summary="Видалити договір")
def delete_contract(contract_id: ContractId):
    contract = db.delete_contract(contract_id)
    if contract is None:
        raise not_found(contract_id)
    return contract
