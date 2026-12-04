import { SourceMarkdown } from "@/features/source-markdown/source-markdown"
import { intl } from "@/i18n/intl"
import { cn } from "@/lib/utils"

import type { ShownOutput } from "./shown-output"

export function StoredOutputView({ output }: { output: ShownOutput }) {
  switch (output.kind) {
    case "markdown":
      return <SourceMarkdown markdown={output.markdown} />
    case "image":
      return (
        // An image the notebook stored, as a data: URI; nothing is fetched.
        <img
          src={output.src}
          alt=""
          loading="lazy"
          decoding="async"
          className="max-w-full rounded-sm bg-white"
        />
      )
    case "text":
      return (
        <pre
          className={cn(
            "max-h-96 overflow-auto font-mono text-xs leading-5 wrap-anywhere whitespace-pre-wrap",
            output.error && "text-destructive"
          )}
        >
          {output.text}
        </pre>
      )
    case "interactive":
      return (
        <p className="text-xs text-muted-foreground italic">
          {intl.formatMessage({
            id: "notebooks_view_interactive_output_body",
            defaultMessage: "Interactive output not shown",
          })}
        </p>
      )
  }
}
