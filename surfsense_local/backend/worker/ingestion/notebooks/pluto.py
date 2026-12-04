"""A Pluto.jl notebook's cells, in the order Pluto shows them."""

import re

from modules.documents.notebooks.formats import PLUTO_CELL
from worker.ingestion.notebooks.cell import Cell
from worker.ingestion.notebooks.dedent import dedented

CELL_ORDER = "Cell order:"
# The package environment Pluto embeds: not the user's cells.
_PACKAGE_CELLS = frozenset(
    {"00000000-0000-0000-0000-000000000001", "00000000-0000-0000-0000-000000000002"}
)
_CELL_METADATA = "# ╠═╡ "
_DISABLED_OPEN = "#=╠═╡"
_DISABLED_CLOSE = "╠═╡ =#"
# Not splitlines(), which also breaks on \f and U+2028: the viewer splits on \n.
_LINE_BREAK = re.compile(r"\r?\n")
_ORDER_LINE = re.compile(r"^# [╠╟][═─](\S+)")
_MARKDOWN = re.compile(r'^md"""(.*)"""$|^md"(.*)"$', re.DOTALL)


def pluto_cells(text: str) -> list[Cell]:
    bodies: dict[str, list[str]] = {}
    order: list[str] = []
    current: list[str] | None = None
    in_order = False
    for line in _LINE_BREAK.split(text):
        if line.startswith(PLUTO_CELL):
            cell_id = line[len(PLUTO_CELL) :].strip()
            in_order = cell_id == CELL_ORDER
            current = None if in_order else bodies.setdefault(cell_id, [])
        elif in_order:
            if match := _ORDER_LINE.match(line):
                order.append(match.group(1))
        elif current is not None and not line.startswith(_CELL_METADATA):
            current.append(line)

    listed = [cell_id for cell_id in order if cell_id in bodies]
    unlisted = [cell_id for cell_id in bodies if cell_id not in set(order)]
    return [
        _cell(cell_id, bodies[cell_id])
        for cell_id in listed + unlisted
        if cell_id not in _PACKAGE_CELLS
    ]


def _cell(cell_id: str, lines: list[str]) -> Cell:
    source = "\n".join(lines).strip("\n").rstrip()
    # A disabled cell is wrapped in a block comment so Julia skips it.
    if source.startswith(_DISABLED_OPEN) and source.endswith(_DISABLED_CLOSE):
        source = (
            source[len(_DISABLED_OPEN) : -len(_DISABLED_CLOSE)].strip("\n").rstrip()
        )
    if match := _MARKDOWN.match(source):
        return Cell(
            "markdown",
            "markdown",
            dedented(match.group(1) or match.group(2) or ""),
            cell_id,
        )
    return Cell("code", "julia", source, cell_id)
