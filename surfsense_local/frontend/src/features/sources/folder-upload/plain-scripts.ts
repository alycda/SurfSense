import { isScriptNotebook } from "@/features/notebooks/detect"

import { isIgnored, type UploadEntry } from "./upload-plan"

const SCRIPT = /\.(jl|py)$/i
// Both tools write their markers in the first lines; a notebook that hides
// them past this is refused by the server with its reason, not lost.
const SNIFFED_BYTES = 64 * 1024

/** A folder's Julia and Python files that are not Pluto or marimo notebooks:
 *  set aside like any unsupported file, rather than each refused by the server. */
export async function findPlainScripts(
  entries: UploadEntry[]
): Promise<Set<File>> {
  const plain = new Set<File>()
  await Promise.all(
    entries.map(async ({ file, relativePath }) => {
      if (!SCRIPT.test(file.name) || isIgnored(relativePath)) return
      try {
        const head = await file.slice(0, SNIFFED_BYTES).text()
        if (!isScriptNotebook(file.name, head)) plain.add(file)
      } catch {
        // Unreadable here (open in another app): the upload reports it as such.
      }
    })
  )
  return plain
}
