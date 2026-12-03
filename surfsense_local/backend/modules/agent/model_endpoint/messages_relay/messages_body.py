"""opencode's Messages request, cut down to what may reach Anthropic with the user's key."""

from typing import Any

# What a request may carry. `metadata` and anything not named here is dropped:
# a field Anthropic adds later reaches it only once it is listed.
_ALLOWED = frozenset(
    {
        "messages",
        "system",
        "tools",
        "tool_choice",
        "max_tokens",
        "stream",
        "thinking",
        "output_config",
        "stop_sequences",
        "temperature",
        "top_p",
        "top_k",
        "cache_control",
        "context_management",
    }
)
# Each has Anthropic reach beyond the request: a server it connects to, a
# container it runs code in. Refused, not dropped, so the turn says why.
_REFUSED = ("mcp_servers", "container")
# A tool opencode defines and runs itself. Every other type is run by Anthropic.
_CLIENT_TOOL = "custom"


class RefusedBodyError(ValueError):
    """The request asks Anthropic for something the agent may not have."""


def allowed_body(
    payload: dict[str, Any], model: str, output_limit: int | None = None
) -> dict[str, Any]:
    """The request as it is sent: under the selected model's name, with only
    listed fields and client tools, and no more output than the model gives."""
    for field in _REFUSED:
        if field in payload:
            raise RefusedBodyError(f"{field} is not available to the agent")
    for tool in payload.get("tools") or []:
        kind = tool.get("type") if isinstance(tool, dict) else None
        if not isinstance(tool, dict) or kind not in (None, _CLIENT_TOOL):
            raise RefusedBodyError(
                f"tools of type {kind!r} are not available to the agent"
            )
    body = {key: value for key, value in payload.items() if key in _ALLOWED}
    body["model"] = model
    asked = body.get("max_tokens")
    if output_limit and isinstance(asked, int) and asked > output_limit:
        body["max_tokens"] = output_limit
    return body
