import asyncio
import os
import json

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

                print("\nCalling preview_order...")

                result = await session.call_tool(
                    "preview_order",
                    arguments={},
                )

                if result.is_error:
                    raise RuntimeError("preview_order failed.")

                for item in result.content:
                    if hasattr(item, "text"):
                        print(item.text)

                print("\nSUCCESS: Order preview completed.")
                print("No order has been placed.")


if __name__ == "__main__":
    asyncio.run(main())
