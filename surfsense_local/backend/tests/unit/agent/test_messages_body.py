"""What of opencode's Messages request reaches Anthropic with the user's key."""

import pytest

from modules.agent.model_endpoint.messages_relay.anthropic_betas import allowed_betas
from modules.agent.model_endpoint.messages_relay.messages_body import (
    RefusedBodyError,
    allowed_body,
)

pytestmark = pytest.mark.unit

MODEL = "claude-opus-5-5"


def request(**extra: object) -> dict:
    """A step as opencode's Anthropic provider sends it."""
    return {
        "model": "surfsense",
        "max_tokens": 32_000,
        "stream": True,
        "system": [
            {
                "type": "text",
                "text": "You work on the user's sources.",
                "cache_control": {"type": "ephemeral"},
            }
        ],
        "messages": [{"role": "user", "content": [{"type": "text", "text": "Hi"}]}],
        "tools": [{"name": "glob", "input_schema": {"type": "object"}}],
        **extra,
    }


def test_the_request_goes_under_the_selected_models_name() -> None:
    """opencode names its own provider's model; the key's owner chose another."""
    assert allowed_body(request(), MODEL)["model"] == MODEL


def test_the_conversation_and_its_cache_marks_are_sent_as_they_came() -> None:
    """A changed prompt is a missed cache, and thinking blocks are bound to their turn."""
    asked = request(
        thinking={"type": "adaptive"},
        tool_choice={"type": "auto"},
        cache_control={"type": "ephemeral"},
        context_management={"edits": []},
        output_config={"effort": "medium"},
        stop_sequences=["END"],
        temperature=0.2,
    )

    body = allowed_body(asked, MODEL)

    assert body == {**asked, "model": MODEL}


def test_a_field_that_is_not_listed_is_left_out() -> None:
    """`metadata` names the user to Anthropic; an unknown field is one nobody weighed."""
    body = allowed_body(
        request(metadata={"user_id": "u1"}, service_tier="priority"), MODEL
    )

    assert not {"metadata", "service_tier"} & body.keys()


@pytest.mark.parametrize("kind", [None, "custom"])
def test_a_tool_opencode_runs_itself_passes(kind: str | None) -> None:
    """With no type, or the one Anthropic gives a client's own tool."""
    tool = {"name": "read", "input_schema": {"type": "object"}}
    if kind:
        tool["type"] = kind

    assert allowed_body(request(tools=[tool]), MODEL)["tools"] == [tool]


@pytest.mark.parametrize(
    "kind",
    ["web_search_20260209", "code_execution_20250825", "future_server_tool_2027"],
)
def test_a_tool_anthropic_would_run_refuses_the_whole_request(kind: str) -> None:
    """It would fetch the web or run code over the user's documents; a new one is refused unnamed."""
    tools = [
        {"name": "glob", "input_schema": {"type": "object"}},
        {"type": kind, "name": "anything"},
    ]

    with pytest.raises(RefusedBodyError, match=kind):
        allowed_body(request(tools=tools), MODEL)


@pytest.mark.parametrize("field", ["mcp_servers", "container"])
def test_a_server_or_container_of_anthropics_refuses_the_request(field: str) -> None:
    """Both have Anthropic reach beyond the request itself."""
    with pytest.raises(RefusedBodyError, match=field):
        allowed_body(request(**{field: []}), MODEL)


def test_no_more_output_is_asked_for_than_the_model_gives() -> None:
    """Anthropic answers a larger `max_tokens` with a 400."""
    assert allowed_body(request(), MODEL, output_limit=8_192)["max_tokens"] == 8_192
    assert allowed_body(request(), MODEL, output_limit=64_000)["max_tokens"] == 32_000
    assert allowed_body(request(), MODEL)["max_tokens"] == 32_000


def test_only_listed_beta_flags_are_passed_on() -> None:
    """A flag for a server tool or the file store is dropped; the rest keep their order."""
    header = "compact-2026-01-12, web-fetch-2025-09-10,interleaved-thinking-2025-05-14"

    assert allowed_betas(header) == "compact-2026-01-12,interleaved-thinking-2025-05-14"
    # a flag of the same harmless kind is still dropped until someone lists it
    assert allowed_betas("fine-grained-tool-streaming-2025-05-14") is None
    assert allowed_betas("mcp-client-2025-11-20") is None
    assert allowed_betas(None) is None


def test_a_tool_schema_that_combines_at_the_top_is_sent_without_that() -> None:
    """Anthropic answers 400 to the whole request for one such tool."""
    rule = [{"if": {"required": ["a"]}, "then": {"required": ["b"]}}]
    schema = {
        "type": "object",
        "properties": {"a": {"type": "string"}, "b": {"anyOf": [{"type": "string"}]}},
        "required": ["a"],
        "allOf": rule,
        "anyOf": rule,
        "oneOf": rule,
    }
    plain = {"name": "plain", "input_schema": {"type": "object", "properties": {}}}
    payload = {"tools": [{"name": "feedback", "input_schema": schema}, plain]}

    sent = allowed_body(payload, "claude-opus-5-5")["tools"]

    assert sent[0] == {
        "name": "feedback",
        "input_schema": {
            "type": "object",
            # below the top, a combinator is the API's to accept
            "properties": {
                "a": {"type": "string"},
                "b": {"anyOf": [{"type": "string"}]},
            },
            "required": ["a"],
        },
    }
    assert sent[1] is plain
    assert "allOf" in schema, "the caller's request is not edited"
