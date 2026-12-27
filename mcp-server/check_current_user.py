import asyncio
import os
import httpx2

async def main():
    token = os.getenv("TWIGGY_TEST_TOKEN")
    if not token:
        raise RuntimeError("TWIGGY_TEST_TOKEN is not set.")

    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {token}"},
        timeout=20
    ) as client:
        response = await client.get(
            "http://localhost:5000/api/users/me"
        )
        print("Authenticated profile response:")
        print(response.status_code)

        data = response.json()
        profile = data.get("data", data)
        print("Authenticated user ID:", profile.get("id"))

asyncio.run(main())
