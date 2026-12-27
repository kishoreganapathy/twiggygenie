import asyncio
import os
import httpx2

ORDER_ID = "37a4970c-3b55-40ec-a543-ea947be3b899"

async def main():
    token = os.getenv("TWIGGY_TEST_TOKEN")

    async with httpx2.AsyncClient(
        headers={"Authorization": f"Bearer {token}"},
        timeout=20
    ) as client:
        response = await client.get(
            f"http://localhost:5000/api/orders/{ORDER_ID}"
        )

        print("Backend tracking status:", response.status_code)
        print("Backend response:")
        print(response.text)

asyncio.run(main())
