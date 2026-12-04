import type { NotebookCell } from "./cell"
import { dedented, trimmed } from "./dedent"

const PLUTO_CELL = "# ╔═╡ "
const CELL_ORDER = "Cell order:"
// The package environment Pluto embeds: not the user's cells.
const PACKAGE_CELLS = new Set([
  "00000000-0000-0000-0000-000000000001",
  "00000000-0000-0000-0000-000000000002",
])
const CELL_METADATA = "# ╠═╡ "
const DISABLED_OPEN = "#=╠═╡"
const DISABLED_CLOSE = "╠═╡ =#"
const ORDER_LINE = /^# [╠╟][═─](\S+)/
const MARKDOWN = /^md"""([\s\S]*)"""$|^md"([\s\S]*)"$/

/** Cells in the order Pluto shows them, its "Cell order" list. */
export function plutoCells(text: string): NotebookCell[] {
  const bodies = new Map<string, string[]>()
  const order: string[] = []
  let current: string[] | null = null
  let inOrder = false
  for (const line of text.split(/\r?\n/)) {
    if (line.startsWith(PLUTO_CELL)) {
      const id = line.slice(PLUTO_CELL.length).trim()
      inOrder = id === CELL_ORDER
      if (inOrder) {
        current = null
      } else {
        if (!bodies.has(id)) bodies.set(id, [])
        current = bodies.get(id)!
      }
    } else if (inOrder) {
      const match = ORDER_LINE.exec(line)
      if (match) order.push(match[1])
    } else if (current !== null && !line.startsWith(CELL_METADATA)) {
      current.push(line)
    }
  }

  const listed = order.filter((id) => bodies.has(id))
  const unlisted = [...bodies.keys()].filter((id) => !order.includes(id))
  return [...listed, ...unlisted]
    .filter((id) => !PACKAGE_CELLS.has(id))
    .map((id) => cell(id, bodies.get(id)!))
}

function cell(id: string, lines: string[]): NotebookCell {
  let source = trimmed(lines.join("\n"))
  // A disabled cell is wrapped in a block comment so Julia skips it.
  if (source.startsWith(DISABLED_OPEN) && source.endsWith(DISABLED_CLOSE)) {
    source = trimmed(source.slice(DISABLED_OPEN.length, -DISABLED_CLOSE.length))
  }
  const markdown = MARKDOWN.exec(source)
  if (markdown) {
    return {
      kind: "markdown",
      language: "markdown",
      source: dedented(markdown[1] ?? markdown[2] ?? ""),
      id,
      outputs: [],
    }
  }
  return { kind: "code", language: "julia", source, id, outputs: [] }
}
