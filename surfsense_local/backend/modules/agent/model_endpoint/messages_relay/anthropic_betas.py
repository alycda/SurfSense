"""The beta flags opencode may pass on to Anthropic.

Each one here changes how a reply is written, streamed or cached. None has
Anthropic reach anything: the flags for its server tools, its file store, MCP
servers and code execution are left out by not being listed. So is every flag
the pinned opencode does not send: a later opencode's are added with it.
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
    }
)


def allowed_betas(header: str | None) -> str | None:
    """The listed flags of a comma-separated header, in its order; None when none is."""
    flags = [flag.strip() for flag in (header or "").split(",")]
    kept = [flag for flag in dict.fromkeys(flags) if flag in _ALLOWED]
    return ",".join(kept) or None
