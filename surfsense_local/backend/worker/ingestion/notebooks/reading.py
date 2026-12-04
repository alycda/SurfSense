"""An uploaded notebook's Markdown body, chosen by its suffix. Docling never reads one."""

from pathlib import Path

from worker.ingestion.notebooks.body import notebook_body
from worker.ingestion.notebooks.cell import Cell
from worker.ingestion.notebooks.ipynb import ipynb_cells
from worker.ingestion.notebooks.marimo import marimo_cells
from worker.ingestion.notebooks.pluto import pluto_cells
from worker.ingestion.notebooks.quarto import quarto_markdown


def notebook_markdown(path: Path) -> str:
    text = path.read_text(encoding="utf-8", errors="replace")
    suffix = path.suffix.lower()
    if suffix == ".qmd":
        return quarto_markdown(text)
    if suffix == ".livemd":
        return text
    return notebook_body(notebook_cells(text, suffix))


def notebook_cells(text: str, suffix: str) -> list[Cell]:
    if suffix == ".ipynb":
        return ipynb_cells(text)
    if suffix == ".jl":
        return pluto_cells(text)
    if suffix == ".py":
        return marimo_cells(text)
    raise ValueError(f"{suffix} is not a cell notebook")
