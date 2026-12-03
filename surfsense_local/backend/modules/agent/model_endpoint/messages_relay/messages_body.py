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
# Anthropic refuses the whole request for one tool whose schema has any of
# these at its top level. A plugin's schema is its server's to write, and the
# server still enforces the rule when the tool is called.
_NOT_AT_THE_TOP = frozenset({"oneOf", "allOf", "anyOf"})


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
    if body.get("tools"):
        body["tools"] = [_accepted(tool) for tool in body["tools"]]
    body["model"] = model
    asked = body.get("max_tokens")
    if output_limit and isinstance(asked, int) and asked > output_limit:
        body["max_tokens"] = output_limit
    return body


def _accepted(tool: dict[str, Any]) -> dict[str, Any]:
    """The tool as it came, unless its schema would fail the request."""
    schema = tool.get("input_schema")
    if not isinstance(schema, dict) or _NOT_AT_THE_TOP.isdisjoint(schema):
        return tool
    kept = {key: value for key, value in schema.items() if key not in _NOT_AT_THE_TOP}
    return tool | {"input_schema": kept}
