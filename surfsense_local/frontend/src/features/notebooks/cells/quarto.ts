// ```{julia}, ```{julia label="x"}, ```{.python}, ```{r, echo=FALSE}; never ```{=html}.
const EXECUTABLE_FENCE =
  /^([ \t]*)(`{3,}|~{3,})[ \t]*\{\.?([A-Za-z][\w+-]*)[ \t,]*([^}]*)\}[ \t]*$/gm

/** A Quarto document as Markdown: `{julia}` fences become `julia` ones, `#|` options kept. */
export function quartoMarkdown(text: string): string {
  return text.replace(
    EXECUTABLE_FENCE,
    (_match, indent: string, fence: string, language: string, attrs: string) =>
      `${indent}${fence}${language.toLowerCase()}${attrs.trim() ? ` ${attrs.trim()}` : ""}`
  )
}
