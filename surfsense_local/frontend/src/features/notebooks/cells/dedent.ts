// Python's textwrap.dedent then strip("\n").rstrip(), as the worker trims:
// the two readers must agree on every cell's text.
export function dedented(text: string): string {
  const lines = text.split("\n").map((line) => (line.trim() ? line : ""))
  let margin: string | null = null
  for (const line of lines) {
    if (!line) continue
    const indent = /^[ \t]*/.exec(line)![0]
    if (margin === null || indent.startsWith(margin)) {
      margin ??= indent
    } else if (margin.startsWith(indent)) {
      margin = indent
    } else {
      let common = 0
      while (common < margin.length && margin[common] === indent[common]) {
        common += 1
      }
      margin = margin.slice(0, common)
    }
  }
  const cut = margin ?? ""
  return trimmed(lines.map((line) => line.slice(cut.length)).join("\n"))
}

/** Blank lines at either end dropped, as the worker's `strip("\n").rstrip()`. */
export function trimmed(text: string): string {
  return text.replace(/^\n+/, "").replace(/\s+$/, "")
}
