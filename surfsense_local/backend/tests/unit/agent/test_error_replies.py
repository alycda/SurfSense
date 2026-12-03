"""A model's error, as opencode will show it: always a sentence under `error.message`."""

import json

import pytest

from modules.agent.model_endpoint.error_replies import (
    anthropic_error,
    as_anthropic_error_body,
    as_error_body,
)

pytestmark = pytest.mark.unit


def _message(content: bytes, status: int = 400) -> str:
    return json.loads(as_error_body(content, status))["error"]["message"]


def test_a_plans_detail_is_shown_as_its_sentence() -> None:
    """The ChatGPT plan words a field it does not take as `detail`; opencode would show the JSON."""
    refused = b'{"detail": "Unsupported parameter: max_output_tokens"}'

    assert _message(refused) == "Unsupported parameter: max_output_tokens"


def test_an_error_with_a_message_passes_as_it_came() -> None:
    """opencode reads a full window from a model's own words."""
    content = json.dumps(
        {"error": {"message": "exceeds the available context size", "code": 400}}
    ).encode()

    assert as_error_body(content, 400) == content


@pytest.mark.parametrize(
    ("content", "said"),
    [
        (b'{"error": "rate limited"}', "rate limited"),
        (b"Bad gateway", "Bad gateway"),
        (b"", "the model answered 502"),
    ],
)
def test_anything_else_becomes_a_message(content: bytes, said: str) -> None:
    """A bare string, plain text, or nothing at all."""
    assert _message(content, 502) == said


def test_anthropics_own_error_passes_as_it_came() -> None:
    """opencode's Anthropic provider reads the type and shows the message."""
    content = json.dumps(
        {
            "type": "error",
            "error": {"type": "overloaded_error", "message": "Overloaded"},
            "request_id": "req_1",
        }
    ).encode()

    assert as_anthropic_error_body(content, 529) == content


@pytest.mark.parametrize(
    ("content", "status", "kind", "said"),
    [
        (b"<html>Bad gateway</html>", 502, "api_error", "<html>Bad gateway</html>"),
        (b"", 503, "api_error", "the model answered 503"),
        (b'{"error": "slow down"}', 429, "rate_limit_error", "slow down"),
        (
            b'{"error": {"message": "no such model"}}',
            404,
            "not_found_error",
            "no such model",
        ),
    ],
)
def test_any_other_refusal_is_put_in_anthropics_shape(
    content: bytes, status: int, kind: str, said: str
) -> None:
    """A proxy between SurfSense and Anthropic answers in its own words."""
    body = json.loads(as_anthropic_error_body(content, status))

    assert body == {"type": "error", "error": {"type": kind, "message": said}}


def test_surfsenses_own_refusal_is_not_retried() -> None:
    """Asking again changes nothing SurfSense refused itself."""
    reply = anthropic_error(409, "no chat model selected")

    assert reply.status_code == 409
    assert reply.headers["x-should-retry"] == "false"
    assert json.loads(reply.body) == {
        "type": "error",
        "error": {"type": "invalid_request_error", "message": "no chat model selected"},
    }
