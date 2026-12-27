import asyncio
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client


async def main():
    url = "http://127.0.0.1:8000/mcp"

    print("Connecting to Twiggy Genie MCP Server...")

    async with streamable_http_client(url) as streams:
        read_stream, write_stream = streams[0], streams[1]

        async with ClientSession(read_stream, write_stream) as session:
            await session.initialize()

            print("\nMCP connection successful!")

            result = await session.list_tools()

            print("\nRegistered MCP tools:")
            for tool in result.tools:
                print(f"- {tool.name}: {tool.description}")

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

            actual = {tool.name for tool in result.tools}

            print("\nVerification:")
            print("Expected:", len(expected))
            print("Registered:", len(actual))

            missing = expected - actual
            extra = actual - expected

            if not missing and not extra:
                print("\nSUCCESS: All eight required tools are registered!")
            else:
                print("\nMISSING:", missing)
                print("EXTRA:", extra)


if __name__ == "__main__":
    asyncio.run(main())
