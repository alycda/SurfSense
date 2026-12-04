"""The notebook formats an upload may be, each with its server-owned MIME type."""

import re

# Not registered types. Each suffix is one format, since a `.jl` or `.py` is
# accepted only as a notebook, so the viewer registry stays keyed by MIME alone.
NOTEBOOK_MIME_BY_SUFFIX = {
    ".ipynb": "application/x-ipynb+json",
    ".qmd": "text/x-quarto",
    ".livemd": "text/x-livebook",
    ".jl": "text/x-pluto",
    ".py": "text/x-marimo",
}
NOTEBOOK_SUFFIXES = frozenset(NOTEBOOK_MIME_BY_SUFFIX)

PLUTO_HEADER = "### A Pluto.jl notebook ###"
PLUTO_CELL = "# ╔═╡ "
_MARIMO_IMPORT = re.compile(r"^import marimo\b", re.MULTILINE)
_MARIMO_APP = re.compile(r"^app\s*=\s*marimo\.App\(", re.MULTILINE)


def is_pluto(text: str) -> bool:
    return text.lstrip("﻿").startswith(PLUTO_HEADER) and PLUTO_CELL in text


def is_marimo(text: str) -> bool:
    return bool(_MARIMO_IMPORT.search(text) and _MARIMO_APP.search(text))
