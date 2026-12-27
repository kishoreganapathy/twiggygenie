
import asyncio
import os

import httpx2
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

MCP_URL = "http://127.0.0.1:8000/mcp"
ORDER_ID = "37a4970c-3b55-40ec-a543-ea947be3b899"


async def main():
    token = os.getenv("TWIGGY_TEST_TOKEN")

    if not token:
        raise RuntimeError(
            "TWIGGY_TEST_TOKEN is not set in this terminal."
        )

    headers = {
        "Authorization": f"Bearer {token}"
    }

    async with httpx2.AsyncClient(
        headers=headers,
        timeout=httpx2.Timeout(30.0, read=300.0),
    ) as http_client:

        async with streamable_http_client(
            MCP_URL,
            http_client=http_client,
        ) as (read_stream, write_stream):

            async with ClientSession(
                read_stream, write_stream
            ) as session:

                await session.initialize()
                print("MCP connection successful.")

                result = await session.call_tool(
                    "track_order",
                    {"order_id": ORDER_ID},
                )

                print("\nOrder tracking response:")
                for item in result.content:
                    if hasattr(item, "text"):
                        print(item.text)

                if result.is_error:
                    raise RuntimeError(
                        "track_order returned an error."
                    )

                print("\nSUCCESS: MCP order tracking passed")


if __name__ == "__main__":
    asyncio.run(main())
