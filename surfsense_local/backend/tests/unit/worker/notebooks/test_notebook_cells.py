"""The worker's cell readers against the fixtures the frontend's viewer is held to."""

import json
from dataclasses import asdict
from pathlib import Path

import pytest

from worker.ingestion.notebooks.ipynb import ipynb_cells
from worker.ingestion.notebooks.quarto import quarto_markdown
from worker.ingestion.notebooks.reading import notebook_cells

pytestmark = pytest.mark.unit

FIXTURES = Path(__file__).resolve().parents[3] / "fixtures" / "notebooks"
EXPECTED = json.loads((FIXTURES / "cells.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("name", sorted(EXPECTED))
def test_cells_match_what_the_viewer_shows(name: str) -> None:
    """Same fixtures, same expected cells as the frontend's reader: they cannot drift apart."""
    text = (FIXTURES / name).read_text(encoding="utf-8")

    cells = notebook_cells(text, Path(name).suffix)

    read = [{k: v for k, v in asdict(cell).items() if k != "outputs"} for cell in cells]
    assert read == EXPECTED[name]


def test_a_quarto_cell_becomes_a_fence_in_its_language_with_its_options() -> None:
    """`#|` options stay in the code, where Quarto reads them."""
    text = (FIXTURES / "week3.qmd").read_text(encoding="utf-8")

    assert quarto_markdown(text) == (FIXTURES / "week3.expected.md").read_text(
        encoding="utf-8"
    )


@pytest.mark.parametrize(
    ("metadata", "language"),
    [
        ({"kernelspec": {"language": "julia"}}, "julia"),
        ({"kernelspec": {"language": "rust"}}, "rust"),
        ({"kernelspec": {"language": "haskell"}}, "haskell"),
        ({"kernelspec": {"language": "Nix"}}, "nix"),
        ({"kernelspec": {"language": "dart"}}, "dart"),
        ({"kernelspec": {"language": "typescript"}}, "typescript"),
        ({"language_info": {"name": "javascript"}}, "javascript"),
        ({"kernelspec": {"language": "python3"}}, "python"),
        ({}, "text"),
    ],
)
def test_code_takes_the_kernel_language(metadata: dict, language: str) -> None:
    """Highlighting and the fence tag follow the kernel's language."""
    notebook = {
        "nbformat": 4,
        "metadata": metadata,
        "cells": [{"cell_type": "code", "source": "x", "outputs": []}],
    }

    assert ipynb_cells(json.dumps(notebook))[0].language == language


def test_a_plain_cell_without_an_id_still_reads() -> None:
    """nbformat before 4.5 has no cell ids."""
    notebook = {
        "nbformat": 4,
        "metadata": {},
        "cells": [{"cell_type": "markdown", "source": ["a", "b"]}],
    }

    assert [(cell.source, cell.id) for cell in ipynb_cells(json.dumps(notebook))] == [
        ("ab", None)
    ]
