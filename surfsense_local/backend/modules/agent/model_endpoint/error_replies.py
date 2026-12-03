"""Errors as opencode's provider for the route reads them.

Its OpenAI-compatible provider reads `{"error": {"message": …}}`; its Anthropic
provider, `{"type": "error", "error": {"type": …, "message": …}}`. opencode
shows that message, and reads a full window from its wording, so a model's own
error passes through with its words intact.
"""

import json

from fastapi.responses import JSONResponse

MAX_MESSAGE_CHARS = 400
# opencode 2.x retries a 409 or a 5xx as a server fault, with backoff, until the
# turn is stopped; asking again changes nothing SurfSense refused itself.
NO_RETRY = {"x-should-retry": "false"}


def error_reply(
    status_code: int, message: str, code: str | None = None
) -> JSONResponse:
    """An error SurfSense raises itself, before the model is asked."""
    error: dict[str, str] = {"message": message}
    if code:
        error["code"] = code
    return JSONResponse({"error": error}, status_code=status_code, headers=NO_RETRY)


def as_error_body(content: bytes, status_code: int) -> bytes:
    """A model's error reply, unchanged when it already has a message, wrapped when not."""
    try:
        body = json.loads(content)
    except ValueError:
        body = None
    if isinstance(body, dict):
        error = body.get("error")
        if isinstance(error, dict) and isinstance(error.get("message"), str):
            return content
        if isinstance(error, str):
            return json.dumps({"error": {"message": error}}).encode()
        # The ChatGPT plan words a refused field as `detail`.
        if isinstance(body.get("detail"), str):
            return json.dumps({"error": {"message": body["detail"]}}).encode()
    text = content.decode(errors="replace").strip()[:MAX_MESSAGE_CHARS]
    return json.dumps(
        {"error": {"message": text or f"the model answered {status_code}"}}
    ).encode()


# The type Anthropic gives each status it answers with; SurfSense's own
# refusals use the same table, so opencode reads them as it reads Anthropic's.
_ANTHROPIC_TYPES = {
    400: "invalid_request_error",
    401: "authentication_error",
    403: "permission_error",
    404: "not_found_error",
    413: "request_too_large",
    429: "rate_limit_error",
    529: "overloaded_error",
}


def anthropic_type(status_code: int) -> str:
    """The error type Anthropic's API pairs with a status."""
    if status_code in _ANTHROPIC_TYPES:
        return _ANTHROPIC_TYPES[status_code]
    return "api_error" if status_code >= 500 else "invalid_request_error"


def anthropic_error_body(kind: str, message: str) -> dict[str, object]:
    return {"type": "error", "error": {"type": kind, "message": message}}


def anthropic_error(
    status_code: int, message: str, kind: str | None = None
) -> JSONResponse:
    """An error SurfSense raises itself on the Messages route, before the model is asked."""
    return JSONResponse(
        anthropic_error_body(kind or anthropic_type(status_code), message),
        status_code=status_code,
        headers=NO_RETRY,
    )


def as_anthropic_error_body(content: bytes, status_code: int) -> bytes:
    """Anthropic's error reply unchanged; anything else in its shape."""
    try:
        body = json.loads(content)
    except ValueError:
        body = None
    message = ""
    if isinstance(body, dict):
        error = body.get("error")
        if isinstance(error, dict) and isinstance(error.get("message"), str):
            if isinstance(error.get("type"), str):
                return content
            message = error["message"]
        elif isinstance(error, str):
            message = error
    if not message:
        text = content.decode(errors="replace").strip()[:MAX_MESSAGE_CHARS]
        message = text or f"the model answered {status_code}"
    return json.dumps(
        anthropic_error_body(anthropic_type(status_code), message)
    ).encode()
