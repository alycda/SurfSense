import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { TooltipProvider } from "@/components/ui/tooltip"
import { render } from "@/test-utils"

import { DashboardPage } from "./dashboard-page"

const WORKSPACES = [1, 2].map((id) => ({
  id,
  name: id === 1 ? "My Workspace" : "Second Workspace",
  created_at: "2026-09-05T00:00:00Z",
  updated_at: "2026-09-05T00:00:00Z",
}))

function thread(id: number, workspaceId: number, title: string) {
  return {
    id,
    workspace_id: workspaceId,
    title,
    uses_agent: false,
    created_at: "2026-10-07T00:00:00Z",
    updated_at: "2026-10-07T00:00:00Z",
  }
}

const THREADS: Record<number, ReturnType<typeof thread>[]> = {
  1: [thread(11, 1, "Budget review"), thread(10, 1, "Q3 rollup")],
  2: [thread(20, 2, "Hiring plan")],
}

function server() {
  return vi.fn(async (input: RequestInfo | URL) => {
    const path = String(input)
    if (path === "/llm/providers") {
      return Response.json([
        { name: "llamacpp", healthy: true, can_download: true },
      ])
    }
    const threads = /^\/workspaces\/(\d+)\/chat\/threads$/.exec(path)
    if (threads) return Response.json(THREADS[Number(threads[1])] ?? [])
    if (/^\/chat\/threads\/\d+\/messages$/.test(path)) return Response.json([])
    if (path.includes("/documents?")) return Response.json([])
    return Response.json({ detail: `Unhandled ${path}` }, { status: 404 })
  })
}

function renderDashboard() {
  return render(
    <TooltipProvider>
      <DashboardPage
        initialProviderAvailable={true}
        selection={{
          model_type: "text_gen",
          provider: "llamacpp",
          connection_id: null,
          name: "llama3.2:1b",
          updated_at: "2026-09-05T00:00:00Z",
        }}
        initialWorkspaces={WORKSPACES}
        onModelSelected={vi.fn()}
      />
    </TooltipProvider>
  )
}

// Looked up afresh each try: opening another workspace remounts the region.
function openChatTitle(name: string) {
  return waitFor(() =>
    within(screen.getByRole("region", { name: "Conversation" })).getByRole(
      "button",
      { name }
    )
  )
}

beforeEach(() => {
  localStorage.clear()
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    configurable: true,
    value: vi.fn(),
  })
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  })
  vi.stubGlobal("surfsense", {
    apiUrl: "",
    platform: "darwin",
    openDocument: vi.fn(async () => ""),
    revealDocument: vi.fn(async () => ""),
  })
  vi.stubGlobal("fetch", server())
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("chat addresses", () => {
  it("opens the chat the address names, over the one open last", async () => {
    localStorage.setItem("surfsense:last-thread:2:v1", "20")
    localStorage.setItem("surfsense:last-workspace:v1", "2")
    window.history.replaceState(null, "", "#/workspaces/1/chats/10")

    renderDashboard()

    expect(await openChatTitle("Q3 rollup")).toBeTruthy()
    expect(window.location.hash).toBe("#/workspaces/1/chats/10")
  })

  it("names the open chat in the address, a step Back can undo", async () => {
    window.history.replaceState(null, "", "#/workspaces/1/chats/10")
    const user = userEvent.setup()
    renderDashboard()
    await openChatTitle("Q3 rollup")
    const before = window.history.length

    const recent = screen.getByRole("navigation", { name: "Recent chats" })
    const link = within(recent).getByRole("link", { name: "Budget review" })
    expect(link.getAttribute("href")).toBe("#/workspaces/1/chats/11")
    await user.click(link)

    expect(await openChatTitle("Budget review")).toBeTruthy()
    expect(window.location.hash).toBe("#/workspaces/1/chats/11")
    expect(window.history.length).toBe(before + 1)
  })

  it("follows the address when it changes, into another workspace too", async () => {
    window.history.replaceState(null, "", "#/workspaces/1/chats/10")
    renderDashboard()
    await openChatTitle("Q3 rollup")

    window.location.hash = "#/workspaces/1/chats/11"
    expect(await openChatTitle("Budget review")).toBeTruthy()

    window.location.hash = "#/workspaces/2/chats/20"
    expect(await openChatTitle("Hiring plan")).toBeTruthy()
  })

  it("replaces an address naming a chat that is gone, so Back never returns to it", async () => {
    window.history.replaceState(null, "", "#/workspaces/1/chats/99")
    const before = window.history.length

    renderDashboard()

    await waitFor(() =>
      expect(window.location.hash).toBe("#/workspaces/1/chats/11")
    )
    expect(window.history.length).toBe(before)
  })

  it("puts back the open chat's address over one naming no workspace", async () => {
    window.history.replaceState(null, "", "#/workspaces/1/chats/10")
    renderDashboard()
    await openChatTitle("Q3 rollup")

    window.location.hash = "#/workspaces/7"

    await waitFor(() =>
      expect(window.location.hash).toBe("#/workspaces/1/chats/10")
    )
    expect(await openChatTitle("Q3 rollup")).toBeTruthy()
  })
})
