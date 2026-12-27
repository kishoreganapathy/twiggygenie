import asyncio
import os

from langchain_mcp_adapters.client import MultiServerMCPClient


async def main():
    token = os.getenv("TWIGGY_TEST_TOKEN")

    if not token:
        raise RuntimeError("TWIGGY_TEST_TOKEN is not configured.")

    client = MultiServerMCPClient({
        "twiggy": {
            "transport": "streamable_http",
            "url": "http://127.0.0.1:8000/mcp",
            "headers": {
                "Authorization": f"Bearer {token}"
            },
        }
    })

    print("Connecting LangChain MCP adapter to Twiggy Genie...")

    tools = await client.get_tools()

    print("\nDiscovered MCP tools:")
    for tool in tools:
        print(f"- {tool.name}")

    expected = {
        "search_restaurants",
        "get_menu",
        "add_to_cart",
        "view_cart",
        "preview_order",
        "place_order",
        "track_order",
        "cancel_order",
    }

    actual = {tool.name for tool in tools}

    missing = expected - actual

    if missing:
        raise RuntimeError(f"Missing MCP tools: {sorted(missing)}")

    print("\nSUCCESS: LangChain discovered all 8 authenticated MCP tools.")


if __name__ == "__main__":
    asyncio.run(main())
