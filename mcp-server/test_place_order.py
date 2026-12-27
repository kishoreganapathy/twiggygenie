
import asyncio
import json
import getpass
import os

from mcp import ClientSession
from mcp.client.streamable_http import (
    create_mcp_http_client,
    streamable_http_client,
)


def get_result_text(result):
    return "\n".join(
        item.text for item in result.content
        if hasattr(item, "text")
    )


async def main():
    token = os.getenv("TWIGGY_TEST_TOKEN")

    if not token:
        raise RuntimeError("TWIGGY_TEST_TOKEN is not set.")

    confirmation_id = getpass.getpass(
        "Enter the confirmation ID from your preview: "
    ).strip()

    if not confirmation_id:
        raise RuntimeError("Confirmation ID cannot be empty.")

    headers = {"Authorization": f"Bearer {token}"}

    async with create_mcp_http_client(headers=headers) as http_client:
        async with streamable_http_client(
            "http://127.0.0.1:8000/mcp",
            http_client=http_client,
        ) as streams:

            async with ClientSession(streams[0], streams[1]) as session:
                await session.initialize()
                print("\nMCP connection successful.")

                print("\nPlacing approved test order...")

                result = await session.call_tool(
                    "place_order",
                    arguments={
                        "confirmation_id": confirmation_id
                    },
                )

                response_text = get_result_text(result)
                print("\nOrder placement response:")
                print(response_text)

                if result.is_error:
                    raise RuntimeError("Order placement failed.")

                try:
                    order_data = json.loads(response_text)
                except json.JSONDecodeError:
                    raise RuntimeError(
                        "Could not parse order placement response."
                    )

                if isinstance(order_data, dict) and order_data.get("error"):
                    raise RuntimeError(
                        f"Backend rejected order: {order_data['error']}"
                    )

                print("\nSUCCESS: First order placement call completed.")

                print("\nTesting confirmation ID reuse...")

                replay = await session.call_tool(
                    "place_order",
                    arguments={
                        "confirmation_id": confirmation_id
                    },
                )

                replay_text = get_result_text(replay)
                print("\nConfirmation reuse response:")
                print(replay_text)

                try:
                    replay_data = json.loads(replay_text)
                except json.JSONDecodeError:
                    replay_data = {}

                rejected = (
                    replay.is_error
                    or (
                        isinstance(replay_data, dict)
                        and bool(replay_data.get("error"))
                    )
                )

                if rejected:
                    print(
                        "\nSUCCESS: Reused confirmation ID was rejected."
                    )
                else:
                    raise RuntimeError(
                        "Confirmation reuse was not rejected. "
                        "Investigate before proceeding."
                    )

                print("\nORDER CONFIRMATION SECURITY TEST PASSED!")


if __name__ == "__main__":
    asyncio.run(main())
