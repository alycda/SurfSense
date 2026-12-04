import { useMemo, useState } from "react"

import { LoadFailedNotice } from "@/features/file-viewers/load-failed-notice"
import { RawText } from "@/features/file-viewers/raw-text"
import type { FileViewerProps } from "@/features/file-viewers/registry"
import { SourceToggle } from "@/features/file-viewers/source-toggle"
import { TooLargeNotice } from "@/features/file-viewers/too-large-notice"
import { useOriginalText } from "@/features/file-viewers/use-original-text"
import { Spinner } from "@/components/ui/spinner"

import type { NotebookCell } from "../cells/cell"
import { CELL_NOTEBOOK_READERS, SAVES_NO_OUTPUTS } from "../cells/read-cells"
import { CellView } from "./cell-view"
import { NoStoredOutputsNotice } from "./no-stored-outputs-notice"

// Most of a notebook's bytes are its embedded images, decoded lazily.
// Not benchmarked: lower it if the rail stalls below it.
export const MAX_NOTEBOOK_PREVIEW_BYTES = 20 * 1024 * 1024

/** A Jupyter, Pluto or marimo notebook, cell by cell, with the outputs it stored. Nothing runs. */
export function NotebookViewer({
  url,
  mimeType,
  actionsContainer,
  onOpen,
}: FileViewerProps) {
  const [retryKey, setRetryKey] = useState(0)
  const [showingSource, setShowingSource] = useState(false)
  const original = useOriginalText(url, MAX_NOTEBOOK_PREVIEW_BYTES, retryKey)
  const text = original.state === "ready" ? original.text : null
  const cells = useMemo(() => readCells(mimeType, text), [mimeType, text])

  switch (original.state) {
    case "loading":
      return (
        <div className="flex h-full items-center justify-center text-muted-foreground">
          <Spinner className="size-6" />
        </div>
      )
    case "failed":
      return (
        <LoadFailedNotice
          status={original.status}
          onRetry={() => setRetryKey((key) => key + 1)}
        />
      )
    case "too-large":
      return <TooLargeNotice onOpen={onOpen} />
    case "ready":
      return (
        <div className="h-full overflow-auto">
          <SourceToggle
            showingSource={showingSource}
            onChange={setShowingSource}
            container={actionsContainer}
          />
          {showingSource || cells === null ? (
            <RawText text={original.text} />
          ) : (
            <div className="flex flex-col gap-4 p-4 text-sm">
              {SAVES_NO_OUTPUTS.has(mimeType) ? (
                <NoStoredOutputsNotice format="reactive" />
              ) : null}
              {cells.map((cell, index) => (
                <CellView
                  key={`${index}-${cell.id ?? ""}`}
                  cell={cell}
                  number={index + 1}
                />
              ))}
            </div>
          )}
        </div>
      )
  }
}

// A file the upload accepted but this reader cannot parse shows as its text.
function readCells(
  mimeType: string,
  text: string | null
): NotebookCell[] | null {
  const read = CELL_NOTEBOOK_READERS[mimeType]
  if (text === null || !read) return null
  try {
    return read(text)
  } catch {
    return null
  }
}
