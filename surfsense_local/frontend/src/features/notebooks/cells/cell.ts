/** What a notebook stored for one output, as nbformat keeps it. */
export type StoredOutput =
  | { kind: "stream"; text: string }
  | { kind: "error"; name: string; value: string; traceback: string[] }
  | { kind: "data"; data: Record<string, unknown> }

/** One cell, as the worker's reader (`worker/ingestion/notebooks/`) also reads it. */
export type NotebookCell = {
  kind: "markdown" | "code" | "raw"
  // The fence tag for code; `markdown` and `text` for the other kinds.
  language: string
  source: string
  // Kept so a later per-cell action can address the cell.
  id: string | null
  outputs: StoredOutput[]
}
