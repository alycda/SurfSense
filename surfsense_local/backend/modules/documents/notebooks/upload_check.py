"""Whether an upload with a notebook suffix is that notebook; raises with the reason."""

import json
from pathlib import Path

from modules.documents.notebooks.formats import is_marimo, is_pluto

NOT_JSON = "This notebook isn't valid JSON, so it can't be read"
NOT_PLUTO = "A .jl file is added only as a Pluto.jl notebook"
NOT_MARIMO = "A .py file is added only as a marimo notebook"


def check_notebook(path: Path, suffix: str) -> None:
    """Called only on text already checked as UTF-8."""
    text = path.read_text(encoding="utf-8")
    if suffix == ".ipynb":
        _check_ipynb(text)
    elif suffix == ".jl" and not is_pluto(text):
        raise ValueError(NOT_PLUTO)
    elif suffix == ".py" and not is_marimo(text):
        raise ValueError(NOT_MARIMO)


def _check_ipynb(text: str) -> None:
    try:
        notebook = json.loads(text)
    except json.JSONDecodeError:
        raise ValueError(NOT_JSON) from None
    if not isinstance(notebook, dict) or not isinstance(notebook.get("cells"), list):
        if isinstance(notebook, dict) and "worksheets" in notebook:
            raise ValueError(_older_format(notebook.get("nbformat")))
        raise ValueError(NOT_JSON)
    if notebook.get("nbformat") != 4:
        raise ValueError(_older_format(notebook.get("nbformat")))


def _older_format(version: object) -> str:
    return f"Only nbformat 4 notebooks can be read; this one is nbformat {version}"
