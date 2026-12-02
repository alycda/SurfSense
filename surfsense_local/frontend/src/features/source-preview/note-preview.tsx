import { useEffect, useState } from "react"

import type { NoteActions } from "@/features/sources/note-editor-dialog"
import {
  ViewerFailed,
  ViewerLoading,
} from "@/features/file-viewers/viewer-status"

type Loaded =
  | { key: string; status: "failed"; message: string }
  | { key: string; status: "ready"; content: string }

/**
 * A note's text as written, read-only. A note is typed into a plain text box,
 * so it shows as plain text; `version` changes after an edit to read it again.
 */
export function NotePreview({
  documentId,
  version,
  load,
}: {
  documentId: number
  version: string
  load: NoteActions["load"]
}) {
  const [attempt, setAttempt] = useState(0)
  const key = `${documentId}:${version}:${attempt}`
  const [loaded, setLoaded] = useState<Loaded | null>(null)

  useEffect(() => {
    let current = true
    load(documentId).then(
      (note) => {
        if (current) setLoaded({ key, status: "ready", content: note.content })
      },
      (cause: unknown) => {
        if (!current) return
        setLoaded({
          key,
          status: "failed",
          message: cause instanceof Error ? cause.message : String(cause),
        })
      }
    )
    return () => {
      current = false
    }
  }, [documentId, key, load])

  if (loaded?.key !== key) return <ViewerLoading />
  if (loaded.status === "failed") {
    return (
      <ViewerFailed
        message={loaded.message}
        onRetry={() => setAttempt((count) => count + 1)}
      />
    )
  }
  return (
    <div className="h-full overflow-auto select-text">
      <p className="p-5 text-sm leading-7 break-words whitespace-pre-wrap">
        {loaded.content}
      </p>
    </div>
  )
}
