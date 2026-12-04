import type { NotebookCell } from "./cell"
import { ipynbCells } from "./ipynb"
import { marimoCells } from "./marimo"
import { plutoCells } from "./pluto"

/** The MIME types the upload assigns to cell notebooks (`notebooks/formats.py`). */
export const CELL_NOTEBOOK_READERS: Record<
  string,
  (text: string) => NotebookCell[]
> = {
  "application/x-ipynb+json": ipynbCells,
  "text/x-pluto": plutoCells,
  "text/x-marimo": marimoCells,
}

/** Pluto and marimo recompute outputs when run; their files keep none. */
export const SAVES_NO_OUTPUTS = new Set(["text/x-pluto", "text/x-marimo"])
