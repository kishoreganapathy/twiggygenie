from pathlib import Path

path = Path("main.py")
source = path.read_text(encoding="utf-8")

if "import httpx" not in source:
    source = source.replace(
        "import time",
        "import time\nimport httpx",
        1
    )

marker = "def session_key("

addition = '''async def fetch_user_profile(user_token: str) -> dict:
    """Load the authenticated user's profile from the backend."""
    backend_url = os.getenv(
        "BACKEND_API_URL",
        "http://localhost:5000"
    ).rstrip("/")

    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.get(
            f"{backend_url}/api/users/me",
            headers={"Authorization": f"Bearer {user_token}"}
        )
        response.raise_for_status()
        payload = response.json()

    profile = payload.get("data", {}).get("profile")

    if not isinstance(profile, dict):
        raise RuntimeError("Invalid user profile returned by backend.")

    return profile


def build_system_prompt(profile: dict) -> str:
    profile_context = {
        "diet": profile.get("diet"),
        "city": profile.get("city"),
        "default_budget_inr": profile.get("defaultBudget"),
        "allergens": profile.get("allergens", []),
    }

    return SYSTEM_PROMPT + """

AUTHENTICATED USER PROFILE:
""" + json.dumps(profile_context, ensure_ascii=False) + """

DISCOVERY RULES:
1. Search immediately when asked to find food or restaurants.
2. Use saved city, diet, allergens and default budget automatically.
3. Never ask for cuisine, rating or open-now preferences before searching.
4. Search restaurants in the saved city.
5. For vegetarian users, inspect menus with veg_type="veg".
6. For Jain users, use veg_type="veg" and jain_friendly=true.
7. Use the saved budget as an initial menu max_price filter.
8. Inspect multiple restaurants and recommend actual available dishes.
9. Present actual prices and do not invent information.
10. The budget is not permission to order. Show the complete payable
    amount and obtain explicit approval before placing any order.
11. Ask optional preference questions only after showing useful results.
12. Never bypass backend food-safety checks.
"""


'''

if "async def fetch_user_profile(user_token: str)" not in source:
    if marker not in source:
        raise RuntimeError("Could not find session_key function.")
    source = source.replace(marker, addition + marker, 1)

old = '''        llm = get_llm()

        graph = create_react_agent(
            model=llm,
            tools=agent_tools,
            prompt=SYSTEM_PROMPT,
            checkpointer=memory,
        )
'''

new = '''        profile = await fetch_user_profile(user_token)
        dynamic_prompt = build_system_prompt(profile)

        llm = get_llm()

        graph = create_react_agent(
            model=llm,
            tools=agent_tools,
            prompt=dynamic_prompt,
            checkpointer=memory,
        )
'''

if old not in source:
    raise RuntimeError("Could not find the expected agent creation block.")

source = source.replace(old, new, 1)
path.write_text(source, encoding="utf-8")

print("SUCCESS: Profile-aware agent prompt installed.")
