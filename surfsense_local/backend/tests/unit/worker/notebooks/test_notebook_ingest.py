"""Ingest reads a notebook with its own reader; Docling never sees one."""

from pathlib import Path
from types import SimpleNamespace

import pytest

from modules.documents.models import DocumentType
from worker.ingestion import parsing

pytestmark = pytest.mark.unit

FIXTURES = Path(__file__).resolve().parents[3] / "fixtures" / "notebooks"


@pytest.mark.parametrize(
    "name", ["ijulia.ipynb", "week3.qmd", "intro.livemd", "day1.jl", "explore.py"]
)
def test_a_notebook_is_read_without_docling(
    monkeypatch: pytest.MonkeyPatch, name: str
) -> None:
    """Docling has no notebook reader and would load its models for nothing."""

    def no_docling(*_args: object, **_kwargs: object) -> None:
        raise AssertionError("Docling read a notebook")

    monkeypatch.setattr(parsing, "convert", no_docling)
    monkeypatch.setattr(parsing, "original_path", lambda _document: FIXTURES / name)
    document = SimpleNamespace(
        document_type=DocumentType.FILE, mime_type="text/x-notebook"
    )

    assert parsing.markdown_for(document).strip()  # type: ignore[arg-type]
