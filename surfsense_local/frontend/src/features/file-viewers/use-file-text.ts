import { useEffect, useState } from "react"

import { intl } from "@/i18n/intl"

// A text past this many characters shows its start: a 50 MB log would stall
// the window to lay out, and the OS app still opens the whole file.
export const TEXT_PREVIEW_LIMIT = 1_000_000

export type FileText =
  | { status: "loading" }
  | { status: "failed"; message: string }
  | { status: "ready"; text: string; truncated: boolean }

/** The original file at `url` as text; `attempt` changes to read it again. */
export function useFileText(url: string, attempt: number): FileText {
  const [state, setState] = useState<FileText & { key: string }>({
    key: "",
    status: "loading",
  })
  const key = `${url}#${attempt}`

  useEffect(() => {
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) {
          throw new Error(
            intl.formatMessage(
              {
                id: "file_viewers_text_load_error",
                defaultMessage:
                  "Server returned {status} while reading the file",
              },
              { status: String(response.status) }
            )
          )
        }
        const text = await response.text()
        setState({
          key,
          status: "ready",
          text: text.slice(0, TEXT_PREVIEW_LIMIT),
          truncated: text.length > TEXT_PREVIEW_LIMIT,
        })
      } catch (cause) {
        if (controller.signal.aborted) return
        setState({
          key,
          status: "failed",
          message: cause instanceof Error ? cause.message : String(cause),
        })
      }
    })()
    return () => controller.abort()
  }, [url, key])

  return state.key === key ? state : { status: "loading" }
}
