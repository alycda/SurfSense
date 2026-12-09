from dataclasses import replace
from typing import Annotated, Any

from fastapi import APIRouter, Body, Depends, Header, HTTPException, Response

from api.dependencies import SessionDep, transact
from modules.agent.launch_key import require_launch_key
from modules.agent.model_endpoint.error_replies import (
    anthropic_error,
    as_anthropic_error_body,
)
from modules.agent.model_endpoint.messages_relay import anthropic_betas
from modules.agent.model_endpoint.messages_relay.messages_body import (
    RefusedBodyError,
    allowed_body,
)
from modules.agent.model_endpoint.messages_relay.request_shape import log_shape
from modules.agent.model_endpoint.model_address import address_selected_model
from modules.agent.model_endpoint.relay import MESSAGES, relay
from modules.egress.service import EgressDeniedError
from modules.llm.activity import ModelBusyError, model_activity
from modules.llm.connections.wire import messages_rules
from modules.llm.resolution import ModelResolutionError

router = APIRouter(
    prefix="/agent/model/anthropic",
    tags=["agent"],
    dependencies=[Depends(require_launch_key)],
)


@router.post(
    "/v1/messages",
    summary="Answer opencode with a Claude model behind an Anthropic key",
)
async def relay_messages(
    payload: Annotated[dict[str, Any], Body()],
    session: SessionDep,
    betas: Annotated[str | None, Header(alias=anthropic_betas.HEADER)] = None,
) -> Response:
    """opencode's Anthropic provider, answered by Anthropic's own Messages API.

    The request is forwarded as opencode wrote it: its cache breakpoints and
    thinking blocks only work unchanged. What it may carry is a list, since it
    is sent with the user's key (`messages_body`, `anthropic_betas`).
    """
    try:
        address = await transact(session, address_selected_model, "messages")
    except ModelResolutionError as failure:
        # A wrong route too: opencode was configured for another one.
        return anthropic_error(409, str(failure))
    except EgressDeniedError as refused:
        return anthropic_error(403, str(refused))
    except HTTPException as failure:
        return anthropic_error(failure.status_code, str(failure.detail))

    try:
        limit = messages_rules(address.name).output_limit
        body = allowed_body(payload, address.name, limit)
    except RefusedBodyError as refused:
        return anthropic_error(400, str(refused))
    log_shape(body)

    try:
        await model_activity.acquire_use(address.activity_key)
    except ModelBusyError as busy:
        return anthropic_error(409, str(busy))

    async def done() -> None:
        await model_activity.release_use(address.activity_key)

    headers = dict(address.headers)
    allowed = anthropic_betas.allowed_betas(betas)
    if allowed:
        headers[anthropic_betas.HEADER] = allowed
    return await relay(
        replace(address, headers=headers),
        body,
        done,
        wire=MESSAGES,
        refusal=_refusal,
    )


def _refusal(status: int, content: bytes) -> tuple[int, bytes]:
    return status, as_anthropic_error_body(content, status)
