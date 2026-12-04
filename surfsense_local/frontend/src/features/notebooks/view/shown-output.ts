import { joined } from "../cells/ipynb"
import type { StoredOutput } from "../cells/cell"

import { htmlAsMarkdown, worksOnlyThroughScript } from "./html-as-markdown"
import { withoutAnsi } from "./without-ansi"

export type ShownOutput =
  | { kind: "markdown"; markdown: string }
  | { kind: "image"; src: string }
  | { kind: "text"; text: string; error: boolean }
  | { kind: "interactive" }

const RASTER = ["image/png", "image/jpeg", "image/gif"] as const
// Shown only through script: never run here, so a placeholder stands in.
const INTERACTIVE =
  /^application\/(javascript|vnd\.jupyter\.widget|vnd\.plotly|vnd\.bokehjs|vnd\.vegalite|vnd\.vega)/

/** The richest representation that can show without running anything:
 *  sanitized HTML, an embedded image, Markdown or LaTeX, then plain text. */
export function shownOutput(output: StoredOutput): ShownOutput | null {
  switch (output.kind) {
    case "stream":
      return { kind: "text", text: withoutAnsi(output.text), error: false }
    case "error": {
      // Python's traceback ends with the message; other kernels' may not.
      const message = withoutAnsi(`${output.name}: ${output.value}`)
      const traceback = withoutAnsi(output.traceback.join("\n"))
      const text = traceback.includes(withoutAnsi(output.value))
        ? traceback
        : [message, traceback].filter(Boolean).join("\n")
      return { kind: "text", text, error: true }
    }
    case "data":
      return shownData(output.data)
  }
}

function shownData(data: Record<string, unknown>): ShownOutput | null {
  const html = joined(data["text/html"])
  if (html && !worksOnlyThroughScript(html)) {
    return { kind: "markdown", markdown: htmlAsMarkdown(html) }
  }
  const svg = joined(data["image/svg+xml"])
  if (svg) {
    return {
      kind: "image",
      src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    }
  }
  for (const type of RASTER) {
    const base64 = joined(data[type]).replace(/\s+/g, "")
    if (base64) return { kind: "image", src: `data:${type};base64,${base64}` }
  }
  const markdown = joined(data["text/markdown"]) || joined(data["text/latex"])
  if (markdown) return { kind: "markdown", markdown }
  const text = joined(data["text/plain"])
  if (text) return { kind: "text", text: withoutAnsi(text), error: false }
  if (html || Object.keys(data).some((type) => INTERACTIVE.test(type))) {
    return { kind: "interactive" }
  }
  return null
}
