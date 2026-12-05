import { useSyncExternalStore } from "react"

/** Below this the three columns do not fit: 56 px of rail, 272, 520 and 400, less the overlap the sidebar gives up. */
export const COMPACT_BELOW = 1168
/** From this an inspected citation or artifact has room beside Studio. */
export const WIDE_FROM = 1920

const COMPACT_QUERY = `(max-width: ${COMPACT_BELOW - 1}px)`
const WIDE_QUERY = `(min-width: ${WIDE_FROM}px)`

/**
 * Which layout the window has room for. `compact` floats the side panels
 * over the chat; `wide` gives what is inspected a pane of its own.
 */
export type LayoutSize = "compact" | "regular" | "wide"

function matches(query: string) {
  return window.matchMedia?.(query)?.matches ?? false
}

function read(): LayoutSize {
  if (matches(COMPACT_QUERY)) return "compact"
  return matches(WIDE_QUERY) ? "wide" : "regular"
}

function subscribe(onChange: () => void) {
  const lists = [COMPACT_QUERY, WIDE_QUERY].map((query) =>
    window.matchMedia?.(query)
  )
  for (const list of lists) list?.addEventListener?.("change", onChange)
  return () => {
    for (const list of lists) list?.removeEventListener?.("change", onChange)
  }
}

export function useLayoutSize(): LayoutSize {
  return useSyncExternalStore(subscribe, read)
}
