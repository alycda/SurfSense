---
status: in-progress
code:
  - surfsense_local/backend/modules/documents/notebooks/
  - surfsense_local/backend/worker/ingestion/notebooks/
  - surfsense_local/frontend/src/features/notebooks/
  - surfsense_local/frontend/src/features/file-viewers/
---

# Notebooks as sources

> Jupyter, Quarto, Pluto.jl, marimo and Livebook files become ordinary `FILE` sources. Search, chat and citations read a deterministic Markdown body made from their cells. Clicking one shows its cells and the outputs stored in the file, rendered without running anything and without a network request.

Students and researchers keep what they learn in notebooks. Today SurfSense refuses `.ipynb`, `.qmd`, `.jl`, `.py` and `.livemd` at upload ([`storage.py`](../../surfsense_local/backend/modules/documents/storage.py)), so the README's NotebookLM-alternative audience cannot add the files they actually have. This builds on the Markdown source viewer from [source preview](source-preview.md) step 3.

## What changes

| | Today | With this |
|---|---|---|
| Upload `.ipynb`, `.qmd`, `.livemd` | refused | accepted; a `.ipynb` must be nbformat 4 JSON |
| Upload `.jl`, `.py` | refused | accepted only as a Pluto.jl or marimo notebook, recognised by content; any other `.jl` or `.py` is still refused, with that reason |
| Folder upload | skips `.git`, `__pycache__`, … | also skips `.ipynb_checkpoints` and `.quarto` |
| Indexed text | none | markdown cells verbatim, code cells fenced in the notebook's language, text outputs as `output` blocks; no images, no HTML, long outputs truncated with a marker |
| Click | none | a cell-by-cell view with stored outputs; Quarto and Livebook render as Markdown |

## Decisions

- **One server-assigned MIME type per format**: `application/x-ipynb+json`, `text/x-quarto`, `text/x-livebook`, `text/x-pluto` and `text/x-marimo`. Because a `.jl` or `.py` is accepted only as a notebook, each suffix maps to one type, and the viewer registry stays keyed by MIME type alone. No new `document_type` ([ADR 0003](../adr/0003-artifacts-as-documents.md)).
- **Nothing runs.** No kernel, no Quarto, no Julia or Python process. Pluto and marimo save no outputs, and a `.qmd` keeps none, so their views show source and say so; the way to see a `.qmd`'s outputs is to render it to `.ipynb` in Quarto and upload that.
- **HTML outputs are sanitized inline, not framed.** They go through the same sanitize and harden pass as a Markdown source: no script, no handler, no remote image. Output that only works through script (widgets, Plotly's HTML, JavaScript) falls back to an image or text the cell also stored, or shows "Interactive output not shown". A frame would need [ADR 0066](../adr/0066-web-pages-are-html-the-model-writes-without-network.md) extended to user files and a navigation guard in Docker.
- **The view picks the richest output it can show safely**: sanitized HTML, then an embedded SVG, PNG, JPEG or GIF as a `data:` URI, then Markdown or LaTeX, then plain text.
- **A notebook's language** is `metadata.kernelspec.language`, else `metadata.language_info.name`; Julia, Rust, Haskell, Nix, Dart, TypeScript, JavaScript and Python are all highlighted by the bundled Shiki. An unknown language shows as plain monospaced text.
- **Cell identity survives** in the view and in the body, where each code fence carries `cell=<n>` and, for `.ipynb` and Pluto, `id=<id>` in its info string. A later per-cell action can attach to it; none is added here.
- **Two readers, one set of fixtures.** The worker (Python) reads cells for indexing and the frontend (TypeScript) reads them for the view. Both are tested against the same fixtures and expected cells, under `backend/tests/fixtures/notebooks/`, so they cannot drift silently.

## Not in scope

- Running code, starting kernels, or rendering Quarto.
- Showing a `.qmd`'s outputs from Quarto's `_freeze/` or `_site/`.
- Keeping notebook images as source figures for the agent.
- Jumping from a citation to the cited cell.
- Interactive outputs in a frame.
- R Markdown, MyST, nbformat 3, Observable and percival notebooks.
