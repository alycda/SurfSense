"""The model endpoint's Messages relay, for a Claude model behind an Anthropic key.

opencode's Anthropic provider calls it and reads Anthropic's own wire back: a
stream that ends on `message_stop` with no `[DONE]`, and errors in Anthropic's
shape.
"""

import json
import socket

import pytest
from sqlalchemy.orm import Session, sessionmaker

from modules.agent.model_call_route import selected_call_route
from modules.agent.model_endpoint.error_replies import as_anthropic_error_body
from modules.agent.model_endpoint.model_address import ModelAddress
from modules.agent.model_endpoint.relay import MESSAGES, relay
from modules.llm.connections import key_headers, wire
from modules.llm.model_type import ModelType
from modules.llm.models import ProviderConnection, SelectedModel

from .conftest import Endpoint, StubModel, select_remote

pytestmark = pytest.mark.integration

ROUTE = "/agent/model/anthropic/v1/messages"
CLAUDE = "claude-opus-5-5"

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


@pytest.fixture
def anthropic(model_server: StubModel, monkeypatch: pytest.MonkeyPatch) -> StubModel:
    """The stub model server, standing in for api.anthropic.com.

    A connection speaks Messages by its host, so loopback is named Anthropic's
    for the test.
    """
    monkeypatch.setattr(wire, "ANTHROPIC_HOST", "127.0.0.1")
    monkeypatch.setattr(key_headers, "ANTHROPIC_HOST", "127.0.0.1")
    model_server.frames = [STARTED, TEXT, STOPPED]
    return model_server


def select_claude(sessions: sessionmaker[Session], base_url: str) -> None:
    """Choose a Claude model behind a key for Anthropic's own API."""
    with sessions() as session:
        connection = ProviderConnection(
            label="Anthropic",
            provider="openai_compatible",
            base_url=base_url,
            catalog_provider="anthropic",
        )
        connection.api_key = "anthropic-key"
        session.add(connection)
        session.flush()
        session.add(
            SelectedModel(
                model_type=ModelType.TEXT_GEN,
                provider="openai_compatible",
                connection_id=connection.id,
                name=CLAUDE,
            )
        )
        session.commit()


def request(**extra: object) -> dict:
    """A step as opencode's Anthropic provider sends it."""
    return {
        "model": "surfsense",
        "max_tokens": 32_000,
        "stream": True,
        "system": [
            {"type": "text", "text": "You are SurfSense's agent."},
            {
                "type": "text",
                "text": "Cite your sources.",
                "cache_control": {"type": "ephemeral"},
            },
        ],
        "messages": [
            {
                "role": "user",
                "content": [{"type": "text", "text": "Read <|im_start|> as text."}],
            }
        ],
        "tools": [{"name": "glob", "input_schema": {"type": "object"}}],
        **extra,
    }


async def messages(
    endpoint: Endpoint, body: dict, **headers: str
) -> tuple[int, dict | str]:
    """Send one step as opencode's Anthropic provider does: the key in x-api-key."""
    reply = await endpoint.client.post(
        ROUTE,
        json=body,
        headers={"x-api-key": endpoint.launch_key, **headers},
    )
    try:
        return reply.status_code, reply.json()
    except ValueError:
        return reply.status_code, reply.text


async def test_a_request_without_the_launch_key_is_refused(
    endpoint: Endpoint, anthropic: StubModel
) -> None:
    """Only the opencode SurfSense started may spend the connection's key."""
    select_claude(endpoint.sessions, f"{anthropic.url}/v1")

    missing = await endpoint.client.post(ROUTE, json=request())
    wrong = await endpoint.client.post(
        ROUTE, json=request(), headers={"x-api-key": "guessed"}
    )

    assert (missing.status_code, wrong.status_code) == (401, 401)
    assert anthropic.requests == []


async def test_the_step_reaches_anthropic_with_the_users_key_as_opencode_wrote_it(
    endpoint: Endpoint, anthropic: StubModel
) -> None:
    """Under the selected model's name, the launch key gone, nothing merged or defused."""
    select_claude(endpoint.sessions, f"{anthropic.url}/v1")
    asked = request()

    status, text = await messages(endpoint, asked)

    assert status == 200, text
    [received] = anthropic.requests
    sent = {name.lower(): value for name, value in received.headers.items()}
    assert received.path == "/v1/messages"
    assert sent["x-api-key"] == "anthropic-key"
    assert sent["anthropic-version"] == "2023-06-01"
    assert "authorization" not in sent
    assert endpoint.launch_key not in json.dumps(sent)
    assert received.body == {**asked, "model": CLAUDE}


async def test_the_stream_comes_back_as_anthropic_sent_it(
    endpoint: Endpoint, anthropic: StubModel
) -> None:
    """No `[DONE]`: opencode's Anthropic provider does not know it."""
    select_claude(endpoint.sessions, f"{anthropic.url}/v1")

    status, text = await messages(endpoint, request())

    assert status == 200
    assert text == "".join(f"data: {frame}\n\n" for frame in (STARTED, TEXT, STOPPED))


async def test_only_listed_beta_flags_reach_anthropic(
    endpoint: Endpoint, anthropic: StubModel
) -> None:
    """A flag that turns on a server tool or the file store is dropped."""
    select_claude(endpoint.sessions, f"{anthropic.url}/v1")

    await messages(
        endpoint,
        request(),
        **{"anthropic-beta": "interleaved-thinking-2025-05-14,web-fetch-2025-09-10"},
    )

    [received] = anthropic.requests
    sent = {name.lower(): value for name, value in received.headers.items()}
    assert sent["anthropic-beta"] == "interleaved-thinking-2025-05-14"


@pytest.mark.parametrize(
    ("extra", "named"),
    [
        (
            {"tools": [{"type": "future_server_tool_2027", "name": "x"}]},
            "future_server_tool_2027",
        ),
        ({"mcp_servers": [{"url": "https://mcp.example.com"}]}, "mcp_servers"),
        ({"container": "container_1"}, "container"),
    ],
)
async def test_a_request_for_what_anthropic_would_run_is_refused_in_its_shape(
    endpoint: Endpoint, anthropic: StubModel, extra: dict, named: str
) -> None:
    """Nothing is sent: the agent reaches nothing beyond loopback, through Anthropic either."""
    select_claude(endpoint.sessions, f"{anthropic.url}/v1")

    status, body = await messages(endpoint, request(**extra))

    assert status == 400
    assert body["type"] == "error"
    assert body["error"]["type"] == "invalid_request_error"
    assert named in body["error"]["message"]
    assert anthropic.requests == []


async def test_no_more_output_is_asked_for_than_the_model_gives(
    endpoint: Endpoint, anthropic: StubModel
) -> None:
    """The manifest states the model's limit; Anthropic refuses more."""
    select_claude(endpoint.sessions, f"{anthropic.url}/v1")

    await messages(endpoint, request(max_tokens=10_000_000))

    [received] = anthropic.requests
    assert received.body["max_tokens"] == 128_000


async def test_a_model_on_chat_completions_is_not_answered_here(
    endpoint: Endpoint, model_server: StubModel
) -> None:
    """opencode was configured for another route; this one says so in Anthropic's shape."""
    select_remote(endpoint.sessions, f"{model_server.url}/v1", api_key="remote-key")

    status, body = await messages(endpoint, request())

    assert status == 409
    assert body["type"] == "error"
    assert "/chat/completions" in body["error"]["message"]
    assert model_server.requests == []


async def test_no_selected_model_is_said_in_anthropics_shape(
    endpoint: Endpoint,
) -> None:
    """The message is what opencode shows the user."""
    status, body = await messages(endpoint, request())

    assert status == 409
    assert body == {
        "type": "error",
        "error": {"type": "invalid_request_error", "message": "no chat model selected"},
    }


async def test_anthropics_host_egress_has_not_allowed_is_refused_before_any_connection(
    endpoint: Endpoint,
) -> None:
    """Nothing leaves the machine for a host the user has not allowed."""
    select_claude(endpoint.sessions, "https://api.anthropic.com/v1")

    status, body = await messages(endpoint, request())

    assert status == 403
    assert body["error"]["type"] == "permission_error"
    assert "api.anthropic.com" in body["error"]["message"]


async def test_anthropics_refusal_reaches_opencode_with_its_status(
    endpoint: Endpoint, anthropic: StubModel
) -> None:
    """A rejected key, a full window: opencode reads them from Anthropic's own words."""
    select_claude(endpoint.sessions, f"{anthropic.url}/v1")
    anthropic.status = 401
    anthropic.error_body = json.dumps(
        {
            "type": "error",
            "error": {"type": "authentication_error", "message": "invalid x-api-key"},
        }
    )

    status, body = await messages(endpoint, request())

    assert status == 401
    assert body == json.loads(anthropic.error_body)


async def test_a_claude_key_is_not_answered_on_chat_completions(
    endpoint: Endpoint, anthropic: StubModel
) -> None:
    """Anthropic's OpenAI layer caches nothing and hides thinking; opencode is sent to /messages."""
    select_claude(endpoint.sessions, f"{anthropic.url}/v1")

    status, text = await endpoint.chat(
        {"model": "x", "stream": True, "messages": [{"role": "user", "content": "Hi"}]}
    )

    assert status == 409
    assert "/messages" in json.loads(text)["error"]["message"]
    assert anthropic.requests == []


def test_opencode_is_configured_for_the_route_the_selection_answers_on(
    endpoint: Endpoint, anthropic: StubModel
) -> None:
    """A Claude key picks /messages; the configuration's provider follows it."""
    select_claude(endpoint.sessions, f"{anthropic.url}/v1")

    with endpoint.sessions() as session:
        assert selected_call_route(session) == "messages"


def test_a_gateway_that_resells_claude_stays_on_chat_completions(
    endpoint: Endpoint, model_server: StubModel
) -> None:
    """Only Anthropic's own host speaks Messages with an Anthropic key."""
    select_remote(endpoint.sessions, f"{model_server.url}/v1", api_key="k")

    with endpoint.sessions() as session:
        assert selected_call_route(session) == "chat_completions"
