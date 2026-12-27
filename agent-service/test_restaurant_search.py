import asyncio
import os
import json

from langchain_mcp_adapters.client import MultiServerMCPClient


def parse_tool_result(result):
    if isinstance(result, list):
        for block in result:
            if isinstance(block, dict) and block.get("type") == "text":
                return json.loads(block["text"])

    if isinstance(result, str):
        return json.loads(result)

    if isinstance(result, dict):
        return result

    raise ValueError(f"Unexpected MCP response: {result}")


async def main():
    token = os.getenv("TWIGGY_TEST_TOKEN")

    if not token:
        raise RuntimeError("TWIGGY_TEST_TOKEN is missing.")

    client = MultiServerMCPClient({
        "twiggy": {
            "transport": "streamable_http",
            "url": "http://127.0.0.1:8000/mcp",
            "headers": {"Authorization": f"Bearer {token}"},
        }
    })

    tools = await client.get_tools()

    search_tool = next(
        t for t in tools if t.name == "search_restaurants"
    )
    menu_tool = next(
        t for t in tools if t.name == "get_menu"
    )

    print("\nSearching restaurants in Chennai...")

    raw_restaurants = await search_tool.ainvoke({
        "city": "Chennai",
        "page": 1,
        "limit": 10,
        "sort_by": "rating",
        "order": "desc",
    })

    restaurants = parse_tool_result(raw_restaurants)
    items = restaurants.get("restaurants", [])

    print(f"\nFound {len(items)} restaurants on this page.")

    for restaurant in items[:5]:
        print(
            f"- {restaurant['name']} "
            f"({restaurant['id']}) | "
            f"{restaurant['cuisine']} | "
            f"Rating: {restaurant['rating']}"
        )

    if not items:
        print("No restaurant records returned.")
        return

    restaurant = items[0]
    restaurant_id = restaurant["id"]

    print(
        f"\nRetrieving vegetarian menu for "
        f"{restaurant['name']} ({restaurant_id})..."
    )

    raw_menu = await menu_tool.ainvoke({
        "restaurant_id": restaurant_id,
        "veg_type": "veg",
        "is_available": True,
        "page": 1,
        "limit": 10,
    })

    menu = parse_tool_result(raw_menu)

    print("\nVEGETARIAN MENU:")
    print(json.dumps(menu, indent=2, ensure_ascii=False))

    print("\nSUCCESS: Restaurant ID and menu lookup tested.")


if __name__ == "__main__":
    asyncio.run(main())
