import asyncio
import os
import json

from langchain_mcp_adapters.client import MultiServerMCPClient


async def main():
    token = os.getenv("TWIGGY_TEST_TOKEN")

    if not token:
        raise RuntimeError("TWIGGY_TEST_TOKEN is missing.")

    client = MultiServerMCPClient({
        "twiggy": {
            "transport": "streamable_http",
            "url": "http://127.0.0.1:8000/mcp",
            "headers": {
                "Authorization": f"Bearer {token}"
            },
        }
    })

    tools = await client.get_tools()

    for tool in tools:
        if tool.name in {"search_restaurants", "get_menu"}:
            print(f"\nTOOL: {tool.name}")
            print("DESCRIPTION:", tool.description)
            print(
                "INPUT SCHEMA:",
                json.dumps(tool.args_schema, indent=2, default=str)
            )


if __name__ == "__main__":
    asyncio.run(main())
