// The server's markers (backend notebooks/formats.py): a `.jl` or `.py` is
// added only when it is one of these notebooks.
const PLUTO_HEADER = "### A Pluto.jl notebook ###"
const PLUTO_CELL = "# ╔═╡ "
const BYTE_ORDER_MARK = new RegExp(`^${String.fromCharCode(0xfeff)}`)
const MARIMO_IMPORT = /^import marimo\b/m
const MARIMO_APP = /^app\s*=\s*marimo\.App\(/m

export function isPlutoNotebook(text: string): boolean {
  return (
    text.replace(BYTE_ORDER_MARK, "").startsWith(PLUTO_HEADER) &&
    text.includes(PLUTO_CELL)
  )
}

export function isMarimoNotebook(text: string): boolean {
  return MARIMO_IMPORT.test(text) && MARIMO_APP.test(text)
}

/** Whether a `.jl` or `.py` file's text is a notebook the upload accepts. */
export function isScriptNotebook(name: string, text: string): boolean {
  const lower = name.toLowerCase()
  if (lower.endsWith(".jl")) return isPlutoNotebook(text)
  if (lower.endsWith(".py")) return isMarimoNotebook(text)
  return true
}
