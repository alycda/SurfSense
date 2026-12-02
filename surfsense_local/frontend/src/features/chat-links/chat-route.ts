// A chat's address inside the app: `#/workspaces/3/chats/42`, or
// `#/workspaces/3` for a new chat. A hash, so it works under Electron's
// file:// page and Docker's static server alike, with no server routes.
export type ChatRoute = { workspaceId: number; threadId: number | null }

const ROUTE = /^#\/workspaces\/(\d+)(?:\/chats\/(\d+))?$/

function positiveId(text: string): number | null {
  const id = Number(text)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export function parseChatRoute(hash: string): ChatRoute | null {
  const match = ROUTE.exec(hash)
  if (!match) return null
  const workspaceId = positiveId(match[1])
  if (workspaceId === null) return null
  if (match[2] === undefined) return { workspaceId, threadId: null }
  const threadId = positiveId(match[2])
  return threadId === null ? null : { workspaceId, threadId }
}

export function chatRouteHash({ workspaceId, threadId }: ChatRoute): string {
  return threadId === null
    ? `#/workspaces/${workspaceId}`
    : `#/workspaces/${workspaceId}/chats/${threadId}`
}

/** The route the window's address names now, if any. */
export function readChatRoute(): ChatRoute | null {
  return parseChatRoute(window.location.hash)
}
