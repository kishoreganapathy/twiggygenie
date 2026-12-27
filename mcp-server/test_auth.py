
import asyncio
import os
from mcp import ClientSession
from mcp.client.streamable_http import (
    create_mcp_http_client,
    streamable_http_client,
)


async def main():
    token = os.getenv("TWIGGY_TEST_TOKEN")

    if not token:
        raise RuntimeError("TWIGGY_TEST_TOKEN is not set.")

    headers = {"Authorization": f"Bearer {token}"}

    async with create_mcp_http_client(headers=headers) as http_client:
        async with streamable_http_client(
            "http://127.0.0.1:8000/mcp",
            http_client=http_client,
        ) as streams:

            async with ClientSession(streams[0], streams[1]) as session:
                await session.initialize()
                print("MCP connection successful.")

                # 1. Add a food-safe dish
                print("\nTesting add_to_cart...")

                add_result = await session.call_tool(
                    "add_to_cart",
                    arguments={
                        "dish_id": "D0428",
                        "quantity": 1,
                    },
                )

                for item in add_result.content:
                    if hasattr(item, "text"):
                        print(item.text)

                if add_result.is_error:
                    raise RuntimeError("add_to_cart failed.")

                print("\nSUCCESS: add_to_cart completed.")

                # 2. Retrieve the updated cart
                print("\nTesting authenticated view_cart...")

                cart_result = await session.call_tool(
                    "view_cart",
                    arguments={},
                )

                for item in cart_result.content:
                    if hasattr(item, "text"):
                        print(item.text)

                if cart_result.is_error:
                    raise RuntimeError("view_cart failed.")

                print("\nSUCCESS: view_cart completed.")

                print("\nALL AUTHENTICATED CART TESTS PASSED!")


if __name__ == "__main__":
    asyncio.run(main())
