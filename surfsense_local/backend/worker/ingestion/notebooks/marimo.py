"""A marimo notebook's cells: each `@app.cell` function, `@app.function` and the setup block."""

import re

from worker.ingestion.notebooks.cell import Cell
from worker.ingestion.notebooks.dedent import dedented

# Not splitlines(), which also breaks on \f and U+2028: the viewer splits on \n.
_LINE_BREAK = re.compile(r"\r?\n")
_DECORATOR = re.compile(r"^@app\.(cell|function)\b")
_SETUP = re.compile(r"^with app\.setup\b.*:\s*$")
_DEF_NAME = re.compile(r"^(?:async\s+)?def\s+(\w+)")
_RETURN = re.compile(r"^return\b")
_CLOSING = re.compile(r"^[)\]}],?\s*$")
_MARKDOWN = re.compile(
    r'^mo\.md\(\s*[rR]?("""|\'\'\'|"|\')(.*?)\1\s*,?\s*\)$', re.DOTALL
)


def marimo_cells(text: str) -> list[Cell]:
    lines = _LINE_BREAK.split(text)
    cells: list[Cell] = []
    index = 0
    while index < len(lines):
        line = lines[index]
        if decorator := _DECORATOR.match(line):
            index = _past_brackets(lines, index)
            start = index
            index = _past_signature(lines, index)
            body_end = _block_end(lines, index)
            name = _DEF_NAME.match(lines[start]) if start < len(lines) else None
            cell_id = name.group(1) if name and name.group(1).strip("_") else None
            if decorator.group(1) == "function":
                source = "\n".join(lines[start:body_end]).rstrip()
                cells.append(Cell("code", "python", source, cell_id))
            else:
                cells.append(_cell(lines[index:body_end], cell_id))
            index = body_end
        elif _SETUP.match(line):
            body_end = _block_end(lines, index + 1)
            cells.append(
                Cell(
                    "code",
                    "python",
                    dedented("\n".join(lines[index + 1 : body_end])),
                    "setup",
                )
            )
            index = body_end
        else:
            index += 1
    return cells


def _cell(body: list[str], cell_id: str | None) -> Cell:
    source = _without_return(dedented("\n".join(body)))
    if match := _MARKDOWN.match(source):
        return Cell("markdown", "markdown", dedented(match.group(2)), cell_id)
    return Cell("code", "python", source, cell_id)


def _without_return(source: str) -> str:
    """marimo ends a cell with `return` of the names it defines: generated, not the user's."""
    lines = source.split("\n")
    for at in range(len(lines) - 1, -1, -1):
        line = lines[at]
        if not line or line[0].isspace():
            continue
        if _RETURN.match(line):
            return "\n".join(lines[:at]).rstrip()
        if not _CLOSING.match(line):
            break
    return source


def _past_brackets(lines: list[str], index: int) -> int:
    """The line after a statement whose brackets may close on a later line."""
    depth = 0
    while index < len(lines):
        depth += _depth(lines[index])
        index += 1
        if depth <= 0:
            break
    return index


def _past_signature(lines: list[str], index: int) -> int:
    depth = 0
    while index < len(lines):
        depth += _depth(lines[index])
        done = depth <= 0 and lines[index].rstrip().endswith(":")
        index += 1
        if done:
            break
    return index


def _block_end(lines: list[str], index: int) -> int:
    """The first line at column 0 that is not blank; blank lines before it are left out."""
    end = index
    while index < len(lines):
        line = lines[index]
        if line.strip():
            if not line[0].isspace():
                break
            end = index + 1
        index += 1
    return end


def _depth(line: str) -> int:
    return sum(line.count(c) for c in "([{") - sum(line.count(c) for c in ")]}")
