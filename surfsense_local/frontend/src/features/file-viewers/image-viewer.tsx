import { useEffect, useState } from "react"

import { intl } from "@/i18n/intl"

import type { FileViewerProps } from "./registry"
import { ViewerFailed, ViewerLoading } from "./viewer-status"

type Loaded =
  | { key: string; status: "loading" }
  | { key: string; status: "failed"; message: string }
  | { key: string; status: "ready"; src: string }

// Read through fetch, as the other viewers are: the route answers as an
// attachment, and a blob URL keeps the image on the app's own origin.
export function ImageViewer({ url, title }: FileViewerProps) {
  const [attempt, setAttempt] = useState(0)
  const key = `${url}#${attempt}`
  const [loaded, setLoaded] = useState<Loaded>({ key: "", status: "loading" })

  useEffect(() => {
    const controller = new AbortController()
    let src: string | null = null
    void (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) {
          throw new Error(
            intl.formatMessage(
              {
                id: "file_viewers_image_load_error",
                defaultMessage:
                  "Server returned {status} while reading the image",
              },
              { status: String(response.status) }
            )
          )
        }
        const blob = await response.blob()
        if (controller.signal.aborted) return
        src = URL.createObjectURL(blob)
        setLoaded({ key, status: "ready", src })
      } catch (cause) {
        if (controller.signal.aborted) return
        setLoaded({
          key,
          status: "failed",
          message: cause instanceof Error ? cause.message : String(cause),
        })
      }
    })()
    return () => {
      controller.abort()
      if (src) URL.revokeObjectURL(src)
    }
  }, [url, key])

  if (loaded.key !== key || loaded.status === "loading") {
    return <ViewerLoading />
  }
  if (loaded.status === "failed") {
    return (
      <ViewerFailed
        message={loaded.message}
        onRetry={() => setAttempt((count) => count + 1)}
      />
    )
  }
  return (
    <div className="flex h-full items-start justify-center overflow-auto p-5">
      <img src={loaded.src} alt={title} className="max-w-full" />
    </div>
  )
}
