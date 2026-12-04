const SCRIPT_OR_STYLE = /<(script|style)\b[\s\S]*?<\/\1\s*>/gi
const SHOWS_SOMETHING = /<(img|svg|table|video)\b/i

/** A stored HTML output fed to the source Markdown renderer, whose sanitizer is
 *  the barrier. Dropping script and style first is cosmetic: their text would
 *  otherwise show. Blank lines go so CommonMark keeps it one HTML block. */
export function htmlAsMarkdown(html: string): string {
  const body = html
    .replace(SCRIPT_OR_STYLE, "")
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .join("\n")
  return `<div>\n${body}\n</div>`
}

/** HTML that shows nothing once its scripts are gone, as Plotly's or a widget's. */
export function worksOnlyThroughScript(html: string): boolean {
  const withoutScripts = html.replace(SCRIPT_OR_STYLE, "")
  if (SHOWS_SOMETHING.test(withoutScripts)) return false
  return !withoutScripts.replace(/<[^>]*>/g, "").trim()
}
