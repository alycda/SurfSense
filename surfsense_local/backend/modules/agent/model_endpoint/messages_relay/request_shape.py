"""A content-free summary of a Messages request, for diagnosing provider refusals.

Temporary (debug): it records the selected model, each message's role and the
type of each content block. A thinking block says only whether it carries a
signature; a text block only its length and whether it holds a `<think` tag.
No text, tool input or tool result is logged.
"""

import json
import logging
from typing import Any

logger = logging.getLogger("uvicorn.error")


def _block(block: Any) -> str:
    if not isinstance(block, dict):
        return type(block).__name__
    kind = str(block.get("type"))
    if kind in ("thinking", "redacted_thinking"):
        return f"{kind}[{'signed' if block.get('signature') or block.get('data') else 'UNSIGNED'}]"
    if kind == "text":
        text = block.get("text") or ""
        tag = "+think_tag" if "<think" in text else ""
        return f"text[{len(text)}{tag}]"
    return kind


def shape(body: dict[str, Any]) -> str:
    """One line: model, then role:block,block per message, oldest first."""
    parts = []
    for message in body.get("messages") or []:
        content = message.get("content")
        blocks = (
            [f"text[{len(content)}{'+think_tag' if '<think' in content else ''}]"]
            if isinstance(content, str)
            else [_block(b) for b in content or []]
        )
        parts.append(f"{str(message.get('role'))[:1]}:{','.join(blocks)}")
    return json.dumps({"model": body.get("model"), "messages": parts})


def log_shape(body: dict[str, Any]) -> None:
    """Log the request's shape; never let the log fail the request."""
    try:
        logger.info("relay-shape %s", shape(body))
    except Exception:  # noqa: BLE001 - a debug log must not break a turn
        logger.warning("relay-shape could not be summarised", exc_info=True)
