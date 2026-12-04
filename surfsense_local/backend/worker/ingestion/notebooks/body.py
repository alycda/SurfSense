"""A notebook's cells as the one Markdown body search, chat and citations read."""

import re

from worker.ingestion.notebooks.cell import Cell, Output

# A stored output past either limit is cut, with a marker: a 50,000-line log
# would otherwise be most of the notebook's passages.
MAX_OUTPUT_LINES = 200
MAX_OUTPUT_CHARS = 10_000

_SAFE_ID = re.compile(r"^[\w.:-]+$")
_BACKTICKS = re.compile(r"`+")


def notebook_body(cells: list[Cell]) -> str:
    """Code fences carry `cell=<n>` and the cell's id, so a passage names its cell."""
    parts: list[str] = []
    for number, cell in enumerate(cells, start=1):
        if cell.kind == "markdown":
            if cell.source:
                parts.append(cell.source)
            continue
        info = cell.language if cell.kind == "code" else "text"
        info += f" cell={number}"
        if cell.id and _SAFE_ID.match(cell.id):
            info += f" id={cell.id}"
        parts.append(fenced(cell.source, info))
        parts.extend(_output_block(output) for output in cell.outputs)
    return "\n\n".join(parts) + "\n"


def fenced(text: str, info: str) -> str:
    longest = max((len(run) for run in _BACKTICKS.findall(text)), default=0)
    fence = "`" * max(3, longest + 1)
    return f"{fence}{info}\n{text}\n{fence}"


def truncated(text: str) -> str:
    lines = text.split("\n")
    kept = lines[:MAX_OUTPUT_LINES]
    kept_text = "\n".join(kept)
    if len(kept_text) > MAX_OUTPUT_CHARS:
        kept_text = kept_text[:MAX_OUTPUT_CHARS]
    omitted = len(lines) - kept_text.count("\n") - 1
    if omitted <= 0 and len(kept_text) == len(text):
        return text
    return f"{kept_text}\n[output truncated: {omitted} more lines]"


def _output_block(output: Output) -> str:
    return fenced(truncated(output.text), output.label)
