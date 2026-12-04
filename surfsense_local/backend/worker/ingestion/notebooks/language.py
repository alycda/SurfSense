"""A kernel's language name as a code fence tag."""

_ALIASES = {"python3": "python", "c++": "cpp", "c#": "csharp", "f#": "fsharp"}


def fence_language(name: object) -> str:
    """Lowercase, as Shiki names languages; `text` when there is none."""
    if not isinstance(name, str) or not name.strip():
        return "text"
    lowered = name.strip().lower()
    return _ALIASES.get(lowered, lowered)
