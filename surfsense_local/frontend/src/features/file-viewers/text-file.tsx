import { useState, type ReactNode } from "react"

import { useFileText } from "./use-file-text"
import { TruncatedNote, ViewerFailed, ViewerLoading } from "./viewer-status"

/** Reads the original as text and hands it to `children`, with its states. */
export function TextFile({
  url,
  children,
}: {
  url: string
  children: (text: string) => ReactNode
}) {
  const [attempt, setAttempt] = useState(0)
  const file = useFileText(url, attempt)
  if (file.status === "loading") return <ViewerLoading />
  if (file.status === "failed") {
    return (
      <ViewerFailed
        message={file.message}
        onRetry={() => setAttempt((count) => count + 1)}
      />
    )
  }
  return (
    <div className="h-full overflow-auto select-text">
      {children(file.text)}
      {file.truncated ? <TruncatedNote /> : null}
    </div>
  )
}
