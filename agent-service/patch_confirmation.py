from pathlib import Path

path = Path("main.py")
source = path.read_text(encoding="utf-8")

# 1. Install MCP result normalization helpers.
start = source.index("def parse_json_if_possible(")
end = source.index("def explicit_approval(", start)

replacement = '''def normalize_mcp_result(value: Any) -> Any:
    """Convert MCP text content blocks into ordinary Python data."""
    if isinstance(value, str):
        try:
            parsed = json.loads(value)
        except (json.JSONDecodeError, TypeError):
            return value
        return normalize_mcp_result(parsed)

    if isinstance(value, list):
        return [normalize_mcp_result(item) for item in value]

    if isinstance(value, dict):
        if value.get("type") == "text" and isinstance(value.get("text"), str):
            return normalize_mcp_result(value["text"])

        return {
            key: normalize_mcp_result(item)
            for key, item in value.items()
        }

    return value


def parse_json_if_possible(value: Any) -> Any:
    return normalize_mcp_result(value)


def find_confirmation_id(value: Any) -> str | None:
    value = normalize_mcp_result(value)

    if isinstance(value, dict):
        for key, item in value.items():
            if key in {"confirmation_id", "confirmationId"}:
                if isinstance(item, str) and item.strip():
                    return item.strip()

            found = find_confirmation_id(item)
            if found:
                return found

    elif isinstance(value, list):
        for item in value:
            found = find_confirmation_id(item)
            if found:
                return found

    return None


def redact_confirmation_id(value: Any) -> Any:
    value = normalize_mcp_result(value)

    if isinstance(value, dict):
        return {
            key: (
                "[stored securely by the application]"
                if key in {"confirmation_id", "confirmationId"}
                else redact_confirmation_id(item)
            )
            for key, item in value.items()
        }

    if isinstance(value, list):
        return [redact_confirmation_id(item) for item in value]

    return value


def order_placement_succeeded(value: Any) -> bool:
    """Return true only when a real PLACED order with an ID is present."""
    value = normalize_mcp_result(value)

    if isinstance(value, dict):
        if value.get("success") is False or value.get("error"):
            return False

        status = str(value.get("status", "")).upper()
        order_id = (
            value.get("id")
            or value.get("orderId")
            or value.get("order_id")
        )

        if status == "PLACED" and order_id:
            return True

        return any(
            order_placement_succeeded(item)
            for item in value.values()
        )

    if isinstance(value, list):
        return any(order_placement_succeeded(item) for item in value)

    return False


'''

source = source[:start] + replacement + source[end:]

# 2. Normalize preview results before extracting and redacting the token.
old_preview = '''                result = await _tool.ainvoke(kwargs)

                confirmation_id = find_confirmation_id(result)
'''

new_preview = '''                result = await _tool.ainvoke(kwargs)
                normalized_result = normalize_mcp_result(result)

                confirmation_id = find_confirmation_id(normalized_result)
'''

if old_preview not in source:
    raise RuntimeError("Preview wrapper block not found.")

source = source.replace(old_preview, new_preview, 1)

old_redaction = "safe_result = redact_confirmation_id(result)"
if old_redaction not in source:
    raise RuntimeError("Preview result redaction line not found.")

source = source.replace(
    old_redaction,
    "safe_result = redact_confirmation_id(normalized_result)",
    1
)

# 3. Replace the application-controlled order approval block by boundaries.
order_start = source.index(
    '            result = await place_order_tool.ainvoke({'
)

order_end = source.index(
    '        profile = await fetch_user_profile(user_token)',
    order_start
)

new_order_block = '''            result = await place_order_tool.ainvoke({
                "confirmation_id": pending["confirmation_id"]
            })

            parsed_result = normalize_mcp_result(result)
            placed = order_placement_succeeded(parsed_result)

            if placed:
                pending_confirmations.pop(key, None)
                message = "Your order has been successfully placed."
            else:
                message = (
                    "The backend did not confirm a placed order. "
                    "Please review the result below. "
                    "No successful order placement is being reported."
                )

            return ChatResponse(
                conversation_id=request.conversation_id,
                response=(
                    message + "\\\\n"
                    + json.dumps(
                        parsed_result,
                        ensure_ascii=False,
                        default=str
                    )
                ),
                order_placed=placed,
            )

'''

source = source[:order_start] + new_order_block + source[order_end:]

path.write_text(source, encoding="utf-8")
print("SUCCESS: Confirmation parsing and order-success validation installed.")
