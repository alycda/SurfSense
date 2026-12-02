import { useEffect } from "react"

import { useStableCallback } from "@/hooks/use-stable-callback"

import { chatRouteHash, readChatRoute } from "./chat-route"

function writeAddress(hash: string, mode: "push" | "replace") {
  // Neither fires hashchange, so writing the address never reads it back.
  if (mode === "push") window.history.pushState(null, "", hash)
  else window.history.replaceState(null, "", hash)
}

/**
 * Keeps the window's address and the open chat in step. The open chat writes
 * its address; a changed address (Back, a link, a typed URL) opens its chat.
 * An address Back should never return to, a chat that is gone or the blank
 * new chat it became, is replaced rather than pushed.
 */
export function useChatAddress({
  workspaceId,
  threadId,
  isKnownThread,
  openWorkspace,
  openThread,
}: {
  workspaceId: number
  threadId: number | null
  isKnownThread: (threadId: number) => boolean
  // False when no such workspace exists; the address then goes back.
  openWorkspace: (workspaceId: number) => boolean
  openThread: (threadId: number | null) => void
}) {
  const known = useStableCallback(isKnownThread)

  useEffect(() => {
    const target = chatRouteHash({ workspaceId, threadId })
    if (window.location.hash === target) return
    const shown = readChatRoute()
    const leavingNothing =
      shown === null ||
      (shown.workspaceId === workspaceId &&
        (shown.threadId === null || !known(shown.threadId)))
    writeAddress(target, leavingNothing ? "replace" : "push")
  }, [workspaceId, threadId, known])

  const follow = useStableCallback(() => {
    const route = readChatRoute()
    const current = chatRouteHash({ workspaceId, threadId })
    if (route === null) {
      writeAddress(current, "replace")
    } else if (route.workspaceId !== workspaceId) {
      if (!openWorkspace(route.workspaceId)) writeAddress(current, "replace")
    } else if (route.threadId !== threadId) {
      openThread(route.threadId)
    }
  })

  useEffect(() => {
    window.addEventListener("hashchange", follow)
    return () => window.removeEventListener("hashchange", follow)
  }, [follow])
}
