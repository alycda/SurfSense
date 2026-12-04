"""A Jupyter notebook's cells and the text of its stored outputs."""

import json
import re
from typing import Any

from worker.ingestion.notebooks.cell import Cell, Output
from worker.ingestion.notebooks.language import fence_language

_ANSI = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)")


def ipynb_cells(text: str) -> list[Cell]:
    notebook = json.loads(text)
    language = notebook_language(notebook.get("metadata") or {})
    cells: list[Cell] = []
    for raw in notebook.get("cells") or []:
        kind = raw.get("cell_type")
        source = joined(raw.get("source")).strip("\n").rstrip()
        cell_id = raw.get("id") if isinstance(raw.get("id"), str) else None
        if kind == "markdown":
            cells.append(Cell("markdown", "markdown", source, cell_id))
        elif kind == "code":
            outputs = tuple(
                output
                for stored in raw.get("outputs") or []
                if (output := _output_text(stored)) is not None
            )
            cells.append(Cell("code", language, source, cell_id, outputs))
        elif kind == "raw":
            cells.append(Cell("raw", "text", source, cell_id))
    return cells


def notebook_language(metadata: dict[str, Any]) -> str:
    kernelspec = metadata.get("kernelspec") or {}
    language_info = metadata.get("language_info") or {}
    return fence_language(kernelspec.get("language") or language_info.get("name"))


def joined(value: object) -> str:
    """nbformat stores multiline text as one string or a list of lines."""
    if isinstance(value, list):
        return "".join(part for part in value if isinstance(part, str))
    return value if isinstance(value, str) else ""


def without_ansi(text: str) -> str:
    return _ANSI.sub("", text)


def _output_text(stored: dict[str, Any]) -> Output | None:
    kind = stored.get("output_type")
    if kind == "stream":
        text = joined(stored.get("text"))
    elif kind in {"execute_result", "display_data"}:
        # Only the plain text: an image or HTML would be noise in the index.
        text = joined((stored.get("data") or {}).get("text/plain"))
    elif kind == "error":
        name = without_ansi(str(stored.get("ename") or ""))
        value = without_ansi(str(stored.get("evalue") or ""))
        return Output("error", f"{name}: {value}" if value else name)
    else:
        return None
    text = without_ansi(text).strip("\n").rstrip()
    return Output("output", text) if text else None
