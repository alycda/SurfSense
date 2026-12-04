import type { NotebookCell, StoredOutput } from "./cell"
import { trimmed } from "./dedent"
import { fenceLanguage } from "./language"

type Json = Record<string, unknown>

const isObject = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** nbformat stores multiline text as one string or a list of lines. */
export function joined(value: unknown): string {
  if (Array.isArray(value)) {
    return value.filter((part) => typeof part === "string").join("")
  }
  return typeof value === "string" ? value : ""
}

export function notebookLanguage(metadata: unknown): string {
  const meta = isObject(metadata) ? metadata : {}
  const kernelspec = isObject(meta.kernelspec) ? meta.kernelspec : {}
  const languageInfo = isObject(meta.language_info) ? meta.language_info : {}
  return fenceLanguage(kernelspec.language || languageInfo.name)
}

export function ipynbCells(text: string): NotebookCell[] {
  const notebook: unknown = JSON.parse(text)
  if (!isObject(notebook) || !Array.isArray(notebook.cells)) return []
  const language = notebookLanguage(notebook.metadata)
  return notebook.cells.flatMap((raw): NotebookCell[] => {
    if (!isObject(raw)) return []
    const source = trimmed(joined(raw.source))
    const id = typeof raw.id === "string" ? raw.id : null
    switch (raw.cell_type) {
      case "markdown":
        return [
          { kind: "markdown", language: "markdown", source, id, outputs: [] },
        ]
      case "code":
        return [
          {
            kind: "code",
            language,
            source,
            id,
            outputs: (Array.isArray(raw.outputs) ? raw.outputs : []).flatMap(
              storedOutput
            ),
          },
        ]
      case "raw":
        return [{ kind: "raw", language: "text", source, id, outputs: [] }]
      default:
        return []
    }
  })
}

function storedOutput(raw: unknown): StoredOutput[] {
  if (!isObject(raw)) return []
  switch (raw.output_type) {
    case "stream":
      return [{ kind: "stream", text: joined(raw.text) }]
    case "error":
      return [
        {
          kind: "error",
          name: String(raw.ename ?? ""),
          value: String(raw.evalue ?? ""),
          traceback: Array.isArray(raw.traceback)
            ? raw.traceback.map(String)
            : [],
        },
      ]
    case "execute_result":
    case "display_data":
      return isObject(raw.data) ? [{ kind: "data", data: raw.data }] : []
    default:
      return []
  }
}
