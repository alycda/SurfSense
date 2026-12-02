import { describe, expect, it } from "vitest"

import { chatRouteHash, parseChatRoute } from "./chat-route"

describe("chat routes", () => {
  it("round-trips a chat and a new chat", () => {
    expect(chatRouteHash({ workspaceId: 3, threadId: 42 })).toBe(
      "#/workspaces/3/chats/42"
    )
    expect(chatRouteHash({ workspaceId: 3, threadId: null })).toBe(
      "#/workspaces/3"
    )
    expect(parseChatRoute("#/workspaces/3/chats/42")).toEqual({
      workspaceId: 3,
      threadId: 42,
    })
    expect(parseChatRoute("#/workspaces/3")).toEqual({
      workspaceId: 3,
      threadId: null,
    })
  })

  it("reads anything else as no route", () => {
    for (const hash of [
      "",
      "#",
      "#/",
      "#/workspaces/0",
      "#/workspaces/-1/chats/2",
      "#/workspaces/3/chats/1.5",
      "#/workspaces/3/chats/",
      "#/workspaces/3/chats/42/extra",
      "#/workspaces/99999999999999999999",
      "#/settings",
    ]) {
      expect(parseChatRoute(hash)).toBeNull()
    }
  })
})
