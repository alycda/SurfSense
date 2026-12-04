import type { NotebookCell } from "./cell"
import { dedented } from "./dedent"

const DECORATOR = /^@app\.(cell|function)\b/
const SETUP = /^with app\.setup\b.*:\s*$/
const DEF_NAME = /^(?:async\s+)?def\s+(\w+)/
const RETURN = /^return\b/
const CLOSING = /^[)\]}],?\s*$/
const MARKDOWN = /^mo\.md\(\s*[rR]?("""|'''|"|')([\s\S]*?)\1\s*,?\s*\)$/

/** Each `@app.cell` function, `@app.function` and the setup block, in file order. */
export function marimoCells(text: string): NotebookCell[] {
  const lines = text.split(/\r?\n/)
  const cells: NotebookCell[] = []
  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    const decorator = DECORATOR.exec(line)
    if (decorator) {
      index = pastBrackets(lines, index)
      const start = index
      index = pastSignature(lines, index)
      const bodyEnd = blockEnd(lines, index)
      const name = start < lines.length ? DEF_NAME.exec(lines[start]) : null
      const id = name && name[1].replace(/_/g, "") ? name[1] : null
      if (decorator[1] === "function") {
        const source = lines.slice(start, bodyEnd).join("\n").trimEnd()
        cells.push({
          kind: "code",
          language: "python",
          source,
          id,
          outputs: [],
        })
      } else {
        cells.push(cell(lines.slice(index, bodyEnd), id))
      }
      index = bodyEnd
    } else if (SETUP.test(line)) {
      const bodyEnd = blockEnd(lines, index + 1)
      const source = dedented(lines.slice(index + 1, bodyEnd).join("\n"))
      cells.push({
        kind: "code",
        language: "python",
        source,
        id: "setup",
        outputs: [],
      })
      index = bodyEnd
    } else {
      index += 1
    }
  }
  return cells
}

function cell(body: string[], id: string | null): NotebookCell {
  const source = withoutReturn(dedented(body.join("\n")))
  const markdown = MARKDOWN.exec(source)
  if (markdown) {
    return {
      kind: "markdown",
      language: "markdown",
      source: dedented(markdown[2]),
      id,
      outputs: [],
    }
  }
  return { kind: "code", language: "python", source, id, outputs: [] }
}

// marimo ends a cell with `return` of the names it defines: generated, not the user's.
function withoutReturn(source: string): string {
  const lines = source.split("\n")
  for (let at = lines.length - 1; at >= 0; at -= 1) {
    const line = lines[at]
    if (!line || /^\s/.test(line)) continue
    if (RETURN.test(line)) return lines.slice(0, at).join("\n").trimEnd()
    if (!CLOSING.test(line)) break
  }
  return source
}

function pastBrackets(lines: string[], index: number): number {
  let depth = 0
  while (index < lines.length) {
    depth += bracketDepth(lines[index])
    index += 1
    if (depth <= 0) break
  }
  return index
}

function pastSignature(lines: string[], index: number): number {
  let depth = 0
  while (index < lines.length) {
    depth += bracketDepth(lines[index])
    const done = depth <= 0 && lines[index].trimEnd().endsWith(":")
    index += 1
    if (done) break
  }
  return index
}

// The first line at column 0 that is not blank; blank lines before it are left out.
function blockEnd(lines: string[], index: number): number {
  let end = index
  while (index < lines.length) {
    const line = lines[index]
    if (line.trim()) {
      if (!/^\s/.test(line)) break
      end = index + 1
    }
    index += 1
  }
  return end
}

function bracketDepth(line: string): number {
  return (
    (line.match(/[([{]/g)?.length ?? 0) - (line.match(/[)\]}]/g)?.length ?? 0)
  )
}
