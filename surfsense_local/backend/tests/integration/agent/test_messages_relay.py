"""The model endpoint's Messages relay, for a Claude model behind an Anthropic key.

opencode's Anthropic provider calls it and reads Anthropic's own wire back: a
stream that ends on `message_stop` with no `[DONE]`, and errors in Anthropic's
shape.
"""

import json
import socket

import pytest

from modules.agent.model_endpoint.error_replies import as_anthropic_error_body
from modules.agent.model_endpoint.model_address import ModelAddress
from modules.agent.model_endpoint.relay import MESSAGES, relay

from .conftest import StubModel

pytestmark = pytest.mark.integration

STARTED = json.dumps({"type": "message_start", "message": {"usage": {}}})
TEXT = json.dumps(
    {
        "type": "content_block_delta",
        "index": 0,
        "delta": {"type": "text_delta", "text": "Hello"},
    }
)
STOPPED = json.dumps({"type": "message_stop"})
OVERLOADED = json.dumps(
    {"type": "error", "error": {"type": "overloaded_error", "message": "Overloaded"}}
)


def _closed_port() -> int:
    """A loopback port nothing listens on: bound once, then released."""
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


async def relayed(url: str, *, stream: bool = True) -> tuple[int, str]:
    """One step sent to `url` on the Messages wire; the reply's status and text."""

    async def done() -> None:
        """Nothing is held in these tests."""

    address = ModelAddress(url, {"x-api-key": "k"}, "claude-opus-5-5", ("test",))
    reply = await relay(
        address,
        {"model": "claude-opus-5-5", "stream": stream, "messages": []},
        done,
        wire=MESSAGES,
        refusal=lambda status, content: (
            status,
            as_anthropic_error_body(content, status),
        ),
    )
    if hasattr(reply, "body_iterator"):
        text = "".join([piece.decode() async for piece in reply.body_iterator])
    else:
        text = reply.body.decode()
    return reply.status_code, text


async def test_a_finished_stream_is_relayed_with_nothing_added(
    model_server: StubModel,
) -> None:
    """Anthropic ends a stream on `message_stop`; `[DONE]` is OpenAI's."""
    model_server.frames = [STARTED, TEXT, STOPPED]

    status, text = await relayed(f"{model_server.url}/v1/messages")

    assert status == 200
    assert text == "".join(f"data: {frame}\n\n" for frame in (STARTED, TEXT, STOPPED))


async def test_a_stream_that_stops_short_is_told_as_an_error(
    model_server: StubModel,
) -> None:
    """opencode's provider would take a cut-off reply for a finished step."""
    model_server.frames = [STARTED, TEXT]

    _, text = await relayed(f"{model_server.url}/v1/messages")

    last = text.strip().split("\n\n")[-1]
    event, data = last.split("\n")
    assert event == "event: error"
    assert json.loads(data.removeprefix("data: ")) == {
        "type": "error",
        "error": {
            "type": "api_error",
            "message": "the model stopped before finishing its reply",
        },
    }


async def test_an_error_anthropic_sends_mid_stream_is_the_only_one(
    model_server: StubModel,
) -> None:
    """It ends the stream as it is; a second error would hide Anthropic's words."""
    model_server.frames = [STARTED, OVERLOADED]

    _, text = await relayed(f"{model_server.url}/v1/messages")

    assert text.count('"type": "error"') == 1
    assert text.endswith(f"data: {OVERLOADED}\n\n")


async def test_a_host_that_cannot_be_reached_is_an_anthropic_shaped_502() -> None:
    """The relay's own refusal is worded for the provider that reads it."""
    status, text = await relayed(f"http://127.0.0.1:{_closed_port()}/v1/messages")

    body = json.loads(text)
    assert status == 502
    assert body["type"] == "error"
    assert body["error"]["type"] == "api_error"
    assert body["error"]["message"].startswith("the model did not answer")


async def test_anthropics_refusal_keeps_its_status_and_words(
    model_server: StubModel,
) -> None:
    """opencode reads a full window, or a rejected key, from them."""
    model_server.status = 400
    model_server.error_body = json.dumps(
        {
            "type": "error",
            "error": {
                "type": "invalid_request_error",
                "message": "prompt is too long: 1200000 tokens > 1000000 maximum",
            },
        }
    )

    status, text = await relayed(f"{model_server.url}/v1/messages")

    assert status == 400
    assert text == model_server.error_body
