"""The beta flags opencode may pass on to Anthropic.

Each one here changes how a reply is written, streamed or cached. None has
Anthropic reach anything: the flags for its server tools, its file store, MCP
servers and code execution are left out by not being listed.
"""

HEADER = "anthropic-beta"

_ALLOWED = frozenset(
    {
        # The four opencode 2.1.2's Anthropic provider sends: the first always,
        # the others when a request compacts, changes its output settings
        # mid-conversation, or binds thinking blocks.
        "interleaved-thinking-2025-05-14",
        "compact-2026-01-12",
        "mid-conversation-output-config-2026-07-01",
        "thinking-binding-controls-2026-08-01",
        # Others of the same kind, for a later opencode.
        "fine-grained-tool-streaming-2025-05-14",
        "token-efficient-tools-2025-02-19",
        "output-128k-2025-02-19",
        "prompt-caching-2024-07-31",
        "extended-cache-ttl-2025-04-11",
        "context-1m-2025-08-07",
        "context-management-2025-06-27",
        "structured-outputs-2025-11-13",
    }
)


def allowed_betas(header: str | None) -> str | None:
    """The listed flags of a comma-separated header, in its order; None when none is."""
    flags = [flag.strip() for flag in (header or "").split(",")]
    kept = [flag for flag in dict.fromkeys(flags) if flag in _ALLOWED]
    return ",".join(kept) or None
