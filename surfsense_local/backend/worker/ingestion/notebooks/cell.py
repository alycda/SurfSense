"""One cell of a notebook, as both the index and the viewer read it."""

from dataclasses import dataclass, field
from typing import Literal

CellKind = Literal["markdown", "code", "raw"]


@dataclass(frozen=True)
class Output:
    """Text a cell stored: `output` for a stream or a result, `error` for an error."""

    label: Literal["output", "error"]
    text: str


@dataclass(frozen=True)
class Cell:
    kind: CellKind
    # The fence tag for code; `markdown` and `text` for the other kinds.
    language: str
    source: str
    # The format's own cell id, where it has one; kept so a later per-cell
    # action can address the cell.
    id: str | None = None
    outputs: tuple[Output, ...] = field(default_factory=tuple)
