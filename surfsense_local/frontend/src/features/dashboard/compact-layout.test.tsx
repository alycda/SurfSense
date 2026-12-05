import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { render } from "@/test-utils"

import { RIGHT_PANEL_KEY, SIDEBAR_KEY } from "./chrome-prefs"
import { DashboardPage } from "./dashboard-page"

const workspace = {
  id: 1,
  name: "My Workspace",
  created_at: "2026-09-05T00:00:00Z",
  updated_at: "2026-09-05T00:00:00Z",
}

function renderDashboard() {
  return render(
    <ThemeProvider>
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
          initialWorkspaces={[workspace]}
          onModelSelected={vi.fn()}
        />
      </TooltipProvider>
    </ThemeProvider>
  )
}

// A phone: every max-width query matches and no min-width one does.
function narrowWindow() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: query.includes("max-width"),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
}

const sidebar = () =>
  document.getElementById("workspace-left-column")!.firstElementChild!
const rightRail = () =>
  document
    .getElementById("workspace-right-panel")!
    .closest('[data-slot="slide-rail"]')!
const chat = () => document.querySelector('[data-slot="chat-column"]')!

beforeEach(() => {
  localStorage.clear()
  narrowWindow()
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  vi.stubGlobal("surfsense", { apiUrl: "", platform: "darwin" })
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const path = String(input)
      if (path === "/llm/providers") {
        return Response.json([
          { name: "llamacpp", healthy: true, can_download: true },
        ])
      }
      if (path.startsWith("/workspaces/1/")) return Response.json([])
      return Response.json({ detail: "not found" }, { status: 404 })
    })
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe("the dashboard on a narrow window", () => {
  it("opens on the chat alone, whatever the wide layout last showed", async () => {
    renderDashboard()

    await screen.findByRole("button", { name: "Show sidebar" })
    expect(
      screen.getByRole("button", { name: "Show right panel" })
    ).toBeTruthy()
    expect(sidebar().hasAttribute("inert")).toBe(true)
    expect(rightRail().hasAttribute("inert")).toBe(true)
    expect(chat().hasAttribute("inert")).toBe(false)
    expect(screen.queryByRole("separator")).toBeNull()
  })

  it("floats one panel at a time over the chat", async () => {
    const user = userEvent.setup()
    renderDashboard()

    await user.click(
      await screen.findByRole("button", { name: "Show sidebar" })
    )
    expect(sidebar().hasAttribute("inert")).toBe(false)
    expect(sidebar().getAttribute("data-drawer")).toBe("sidebar")
    expect(chat().hasAttribute("inert")).toBe(true)
    // Floating, it takes no width from the chat and has no edge to drag.
    expect(document.getElementById("workspace-left-column")!.style.width).toBe(
      "0px"
    )
    expect(screen.queryByRole("separator")).toBeNull()

    await user.click(screen.getByRole("button", { name: "Show right panel" }))
    expect(sidebar().hasAttribute("inert")).toBe(true)
    expect(rightRail().hasAttribute("inert")).toBe(false)
  })

  it("closes the panel on Escape and on a press outside it", async () => {
    const user = userEvent.setup()
    renderDashboard()

    await user.click(
      await screen.findByRole("button", { name: "Show sidebar" })
    )
    await user.keyboard("{Escape}")
    expect(sidebar().hasAttribute("inert")).toBe(true)

    await user.click(screen.getByRole("button", { name: "Show sidebar" }))
    await user.click(document.querySelector('[data-slot="drawer-scrim"]')!)
    expect(sidebar().hasAttribute("inert")).toBe(true)
    expect(chat().hasAttribute("inert")).toBe(false)
  })

  it("closes the sidebar when a new chat is started from it", async () => {
    const user = userEvent.setup()
    renderDashboard()

    await user.click(
      await screen.findByRole("button", { name: "Show sidebar" })
    )
    await user.click(screen.getByRole("button", { name: "New chat" }))
    expect(sidebar().hasAttribute("inert")).toBe(true)
  })

  it("leaves the wide layout's own choices as they were", async () => {
    const user = userEvent.setup()
    localStorage.setItem(SIDEBAR_KEY, "open")
    localStorage.setItem(RIGHT_PANEL_KEY, "collapsed")
    renderDashboard()

    await user.click(
      await screen.findByRole("button", { name: "Show sidebar" })
    )
    await user.click(screen.getByRole("button", { name: "Show right panel" }))
    await user.keyboard("{Escape}")

    expect(localStorage.getItem(SIDEBAR_KEY)).toBe("open")
    expect(localStorage.getItem(RIGHT_PANEL_KEY)).toBe("collapsed")
  })
})
