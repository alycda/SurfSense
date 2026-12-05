import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { TooltipProvider } from "@/components/ui/tooltip"
import { render } from "@/test-utils"

import { DashboardPage } from "./dashboard-page"

const workspace = {
  id: 1,
  name: "My Workspace",
  created_at: "2026-09-05T00:00:00Z",
  updated_at: "2026-09-05T00:00:00Z",
}

const summary = {
  id: 41,
  document_id: 141,
  format: "summary",
  generation: 1,
  title: "Quarterly summary",
  status: "ready",
  error_message: null,
  created_at: "2026-11-03T09:00:00Z",
  updated_at: "2026-11-03T09:00:00Z",
  version: { root_id: 41, number: 1, parent_id: null },
  spec_kind: null,
  refinable: false,
  image_editable: false,
}

function windowWidth(wide: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (query: string) => ({
      matches: wide && query.includes("min-width"),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
}

function renderDashboard() {
  return render(
    <TooltipProvider>
      <DashboardPage
        initialProviderAvailable={true}
        selection={null}
        initialWorkspaces={[workspace]}
        onModelSelected={vi.fn()}
      />
    </TooltipProvider>
  )
}

const studio = () =>
  screen.queryByRole("complementary", { name: "Workspace artifacts" })

beforeEach(() => {
  localStorage.clear()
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
      if (path === "/workspaces/1/artifacts") return Response.json([summary])
      if (path === "/artifacts/41") {
        return Response.json({
          ...summary,
          content: "Revenue grew.",
          files: [],
          quiz_state: null,
          flashcard_state: null,
          revision: null,
        })
      }
      return Response.json([])
    })
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe("an opened artifact", () => {
  it("takes Studio's place on a window of ordinary width", async () => {
    windowWidth(false)
    const user = userEvent.setup()
    renderDashboard()

    await user.click(
      await screen.findByRole("button", { name: "Quarterly summary" })
    )
    await screen.findByRole("button", { name: "Close artifact" })
    expect(studio()).toBeNull()
  })

  it("opens in a pane of its own beside Studio on a wide window", async () => {
    windowWidth(true)
    const user = userEvent.setup()
    renderDashboard()

    await user.click(
      await screen.findByRole("button", { name: "Quarterly summary" })
    )
    const close = await screen.findByRole("button", { name: "Close artifact" })
    expect(studio()).toBeTruthy()
    // Each pane has its own edge to drag.
    expect(
      screen.getByRole("separator", { name: "Resize preview" })
    ).toBeTruthy()
    expect(
      screen.getByRole("separator", { name: "Resize right panel" })
    ).toBeTruthy()

    await user.click(close)
    expect(studio()).toBeTruthy()
    expect(
      screen.queryByRole("separator", { name: "Resize preview" })
    ).toBeNull()
  })
})
