"""The Markdown body a notebook is indexed and cited as."""

import json
from pathlib import Path

import pytest

from worker.ingestion.notebooks.body import MAX_OUTPUT_LINES
from worker.ingestion.notebooks.reading import notebook_markdown

pytestmark = pytest.mark.unit

FIXTURES = Path(__file__).resolve().parents[3] / "fixtures" / "notebooks"
PNG = "iVBORw0KGgoAAAANSUHEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="


def test_cells_and_their_text_outputs_read_in_order() -> None:
    """Chat can answer what a cell printed from its passage."""
    body = notebook_markdown(FIXTURES / "ijulia.ipynb")

    assert body == (
        "# Week 3\n\nEuler: $e^{i\\pi}$\n\n"
        "```julia cell=2 id=answer\nprintln(42)\n```\n\n"
        "```output\n42\n```\n\n"
        "```julia cell=3 id=plot\nusing Plots\nplot(sin)\n```\n\n"
        "```output\nPlot{Plots.GRBackend() n=1}\n```\n\n"
        "```julia cell=4 id=oops\n1 ÷ 0\n```\n\n"
        "```error\nDivideError: DivideError: integer division error\n```\n"
    )


def test_no_image_data_or_html_reaches_the_index(tmp_path: Path) -> None:
    """Base64 and markup would fill passages with noise."""
    images = [
        {
            "cell_type": "code",
            "source": f"plot({n})",
            "outputs": [{"output_type": "display_data", "data": {"image/png": PNG}}],
        }
        for n in range(20)
    ]
    html = {
        "cell_type": "code",
        "source": "df",
        "outputs": [
            {
                "output_type": "execute_result",
                "data": {
                    "text/html": "<table><tr><td>1</td></tr></table>",
                    "text/plain": "   a\n0  1",
                },
            }
        ],
    }
    log = {
        "cell_type": "code",
        "source": "train()",
        "outputs": [
            {
                "output_type": "stream",
                "name": "stdout",
                "text": "".join(f"step {n}\n" for n in range(50_000)),
            }
        ],
    }
    notebook = tmp_path / "big.ipynb"
    notebook.write_text(
        json.dumps({"nbformat": 4, "metadata": {}, "cells": [*images, html, log]}),
        encoding="utf-8",
    )

    body = notebook_markdown(notebook)

    assert PNG not in body
    assert "<table>" not in body
    assert "   a\n0  1" in body
    assert f"step {MAX_OUTPUT_LINES - 1}\n" in body
    assert f"step {MAX_OUTPUT_LINES}\n" not in body
    assert f"[output truncated: {50_000 - MAX_OUTPUT_LINES} more lines]" in body


def test_a_fence_inside_a_cell_cannot_close_its_block(tmp_path: Path) -> None:
    """A cell printing backticks must not end its own block early."""
    notebook = tmp_path / "fence.ipynb"
    notebook.write_text(
        json.dumps(
            {
                "nbformat": 4,
                "metadata": {"kernelspec": {"language": "python"}},
                "cells": [
                    {"cell_type": "code", "source": 'print("```")', "outputs": []}
                ],
            }
        ),
        encoding="utf-8",
    )

    assert notebook_markdown(notebook) == '````python cell=1\nprint("```")\n````\n'


def test_pluto_and_marimo_read_as_cells_and_livebook_as_itself() -> None:
    """Pluto and marimo go through the cell body; Livebook is already Markdown."""
    assert notebook_markdown(FIXTURES / "day1.jl").startswith(
        "# Day 1\n\nThe value of `x` is below.\n\n"
        "```julia cell=2 id=0a1b2c3d-0000-4000-8000-000000000003\nx = 1 + 1\n```"
    )
    assert "```python cell=3 id=total\ntotal = sum(values)" in notebook_markdown(
        FIXTURES / "explore.py"
    )
    livebook = FIXTURES / "intro.livemd"
    assert notebook_markdown(livebook) == livebook.read_text(encoding="utf-8")
