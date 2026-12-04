import { SourceMarkdown } from "@/features/source-markdown/source-markdown"

import type { NotebookCell } from "../cells/cell"
import { CodeBlock } from "./code-block"
import { shownOutput } from "./shown-output"
import { StoredOutputView } from "./stored-output-view"

export function CellView({
  cell,
  number,
}: {
  cell: NotebookCell
  number: number
}) {
  return (
    <section
      data-cell-number={number}
      data-cell-id={cell.id ?? undefined}
      data-cell-language={cell.language}
      className="min-w-0"
    >
      {cell.kind === "markdown" ? (
        <SourceMarkdown markdown={cell.source} />
      ) : (
        <CodeBlock
          code={cell.source}
          language={cell.kind === "code" ? cell.language : "text"}
        />
      )}
      {cell.outputs.map((stored, index) => {
        const output = shownOutput(stored)
        return output ? (
          <div key={index} className="mt-2 border-l-2 pl-3">
            <StoredOutputView output={output} />
          </div>
        ) : null
      })}
    </section>
  )
}
