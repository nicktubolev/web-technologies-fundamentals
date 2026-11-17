"""Starts server.py over stdio as an MCP client would and calls every tool once."""

import asyncio
import json
import sys
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

SERVER = Path(__file__).with_name("server.py")

CALLS = [
    ("get_table_info", {}),
    ("list_contracts", {}),
    ("get_contract", {"contract_id": 3}),
    ("sort_contracts", {"field": "end_date", "descending": True, "limit": 3}),
    ("search_contracts", {"company": "київстар"}),
    ("search_contracts", {"contract_type": "Постачання", "active_on": "2026-11-14"}),
    ("add_contract", {"client_company": "ТОВ «Тест MCP»", "contract_type": "Оренди", "start_date": "2026-01-01", "end_date": "2026-12-31"}),
    ("get_contract", {"contract_id": 999}),
]


def compact(text: str) -> str:
    try:
        return json.dumps(json.loads(text), ensure_ascii=False)
    except json.JSONDecodeError:
        return text


async def main() -> None:
    params = StdioServerParameters(command=sys.executable, args=[str(SERVER)])
    async with stdio_client(params) as (read, write), ClientSession(read, write) as session:
        await session.initialize()
        tools = await session.list_tools()
        print("Tools:", ", ".join(tool.name for tool in tools.tools))
        for name, arguments in CALLS:
            result = await session.call_tool(name, arguments)
            text = "\n".join(compact(item.text) for item in result.content)
            status = "ERROR" if result.is_error else "ok"
            print(f"\n[{status}] {name}({arguments})\n{text}")


asyncio.run(main())
