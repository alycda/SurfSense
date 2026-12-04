"""A Quarto document as Markdown: an executable `{julia}` fence becomes a `julia` one."""

import re

# ```{julia}, ```{julia label="x"}, ```{.python}, ```{r, echo=FALSE}; never ```{=html}.
_EXECUTABLE_FENCE = re.compile(
    r"^(?P<indent>[ \t]*)(?P<fence>`{3,}|~{3,})[ \t]*\{\.?(?P<lang>[A-Za-z][\w+-]*)[ \t,]*(?P<attrs>[^}]*)\}[ \t]*$",
    re.MULTILINE,
)


def quarto_markdown(text: str) -> str:
    """`#|` options stay in the code, where Quarto reads them."""
    return _EXECUTABLE_FENCE.sub(_plain_fence, text)


def _plain_fence(match: re.Match[str]) -> str:
    attrs = match.group("attrs").strip()
    tag = match.group("lang").lower() + (f" {attrs}" if attrs else "")
    return f"{match.group('indent')}{match.group('fence')}{tag}"
