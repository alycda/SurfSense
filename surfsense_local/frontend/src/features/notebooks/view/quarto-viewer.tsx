import { useState } from "react"

import { LoadFailedNotice } from "@/features/file-viewers/load-failed-notice"
import { MAX_MARKDOWN_PREVIEW_BYTES } from "@/features/file-viewers/markdown-viewer"
import { RawText } from "@/features/file-viewers/raw-text"
import type { FileViewerProps } from "@/features/file-viewers/registry"
import { SourceToggle } from "@/features/file-viewers/source-toggle"
import { TooLargeNotice } from "@/features/file-viewers/too-large-notice"
import { useOriginalText } from "@/features/file-viewers/use-original-text"
import { SourceMarkdown } from "@/features/source-markdown/source-markdown"
import { Spinner } from "@/components/ui/spinner"

import { quartoMarkdown } from "../cells/quarto"
import { NoStoredOutputsNotice } from "./no-stored-outputs-notice"

/** A Quarto document as Markdown, its cells highlighted in their language. */
export function QuartoViewer({
  url,
  actionsContainer,
  onOpen,
}: FileViewerProps) {
  const [retryKey, setRetryKey] = useState(0)
  const [showingSource, setShowingSource] = useState(false)
  const original = useOriginalText(url, MAX_MARKDOWN_PREVIEW_BYTES, retryKey)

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
          {showingSource ? (
            <RawText text={original.text} />
          ) : (
            <div className="p-4">
              <NoStoredOutputsNotice format="quarto" />
              <SourceMarkdown markdown={quartoMarkdown(original.text)} />
            </div>
          )}
        </div>
      )
  }
}
