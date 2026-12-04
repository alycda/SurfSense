"""Python's `textwrap.dedent` and trimming, named here so the TypeScript reader matches it."""

import textwrap


def dedented(text: str) -> str:
    """Common indent removed, blank lines at either end dropped."""
    return textwrap.dedent(text).strip("\n").rstrip()
