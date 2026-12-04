import { intl } from "@/i18n/intl"

/** Said once above a notebook whose file keeps no outputs, so none are missing by mistake. */
export function NoStoredOutputsNotice({
  format,
}: {
  format: "quarto" | "reactive"
}) {
  return (
    <p className="mb-4 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
      {format === "quarto"
        ? intl.formatMessage({
            id: "notebooks_view_no_outputs_quarto_body",
            defaultMessage:
              "A .qmd file keeps no outputs. To see them, render it to .ipynb in Quarto and add that.",
          })
        : intl.formatMessage({
            id: "notebooks_view_no_outputs_reactive_body",
            defaultMessage:
              "This notebook keeps no outputs: they are computed when it runs.",
          })}
    </p>
  )
}
