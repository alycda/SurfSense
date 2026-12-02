import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { FeatureBadge } from "@/components/feature-badge"
import { render } from "@/test-utils"

import { LeftSidebar, type SidebarNavAction } from "./left-sidebar"

function UnplugIcon(props: { className?: string }) {
  return <svg data-testid="unplug-icon" {...props} />
}

const noop = () => {}

function baseProps() {
  return {
    threads: [],
    activeThreadId: null,
    autoNamingThreadId: null,
    animatingTitleThreadId: null,
    isLoadingThreads: false,
    onNewChat: vi.fn(),
    onSelectThread: vi.fn(),
    onRenameThread: vi.fn(async () => true),
    onDeleteThread: vi.fn(async () => undefined),
    onTitleAnimationComplete: vi.fn(),
    sources: <div data-testid="sources-slot">Sources go here</div>,
  }
}

afterEach(() => {
  cleanup()
  // Folding the recent chats is remembered.
  localStorage.clear()
})

describe("LeftSidebar", () => {
  it("keeps the brand, New chat and Chats rows, with the sources slot below", () => {
    render(<LeftSidebar {...baseProps()} />)

    const brand = screen.getByRole("heading", { name: "SurfSense" })
    expect(brand.className).toContain("brand-wordmark")
    expect(brand.className).toContain("select-none")

    const newChat = screen.getByRole("button", { name: "New chat" })
    expect(newChat.getAttribute("data-variant")).toBe("ghost")
    // Inset as the brand is, under the header row every column shares.
    expect(newChat.parentElement?.className).toContain("px-3")

    expect(screen.getByRole("button", { name: "Chats" })).toBeTruthy()
    expect(screen.getByTestId("sources-slot")).toBeTruthy()
  })

  it("opens the chats dialog from the Chats row", async () => {
    const user = userEvent.setup()
    render(
      <LeftSidebar
        {...baseProps()}
        threads={[
          {
            id: 1,
            workspace_id: 1,
            title: "Past chat",
            uses_agent: false,
            created_at: "2026-09-08T00:00:00Z",
            updated_at: "2026-09-08T00:00:00Z",
          },
        ]}
      />
    )

    expect(screen.queryByRole("dialog")).toBeNull()
    await user.click(screen.getByRole("button", { name: "Chats" }))
    expect(screen.getByRole("dialog")).toBeTruthy()
    expect(
      within(screen.getByRole("dialog")).getByRole("link", {
        name: "Past chat",
      })
    ).toBeTruthy()
  })

  it("lists the five latest chats as links to them, above the sources", async () => {
    const onSelectThread = vi.fn()
    const user = userEvent.setup()
    const threads = [1, 2, 3, 4, 5, 6].map((id) => ({
      id,
      workspace_id: 7,
      title: `Chat ${id}`,
      uses_agent: false,
      created_at: "2026-09-08T00:00:00Z",
      updated_at: "2026-09-08T00:00:00Z",
    }))
    render(
      <LeftSidebar
        {...baseProps()}
        threads={threads}
        activeThreadId={2}
        onSelectThread={onSelectThread}
      />
    )

    const recent = screen.getByRole("navigation", { name: "Recent chats" })
    const links = within(recent).getAllByRole("link")
    expect(links.map((link) => link.getAttribute("aria-label"))).toEqual([
      "Chat 1",
      "Chat 2",
      "Chat 3",
      "Chat 4",
      "Chat 5",
    ])
    expect(links[1].getAttribute("aria-current")).toBe("page")
    expect(links[2].getAttribute("href")).toBe("#/workspaces/7/chats/3")
    expect(
      recent.compareDocumentPosition(screen.getByTestId("sources-slot")) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()

    await user.click(links[2])
    expect(onSelectThread).toHaveBeenCalledWith(3)
    // Opened in place: the click does not also move the address itself.
    expect(window.location.hash).toBe("")
  })

  it("folds the recent chats away and keeps them folded", async () => {
    const user = userEvent.setup()
    const threads = [
      {
        id: 1,
        workspace_id: 1,
        title: "Past chat",
        uses_agent: false,
        created_at: "2026-09-08T00:00:00Z",
        updated_at: "2026-09-08T00:00:00Z",
      },
    ]
    const view = render(<LeftSidebar {...baseProps()} threads={threads} />)

    await user.click(screen.getByRole("button", { name: "Recent" }))
    expect(screen.queryByRole("link", { name: "Past chat" })).toBeNull()

    view.unmount()
    render(<LeftSidebar {...baseProps()} threads={threads} />)
    expect(
      screen
        .getByRole("button", { name: "Recent" })
        .getAttribute("aria-expanded")
    ).toBe("false")
    expect(screen.queryByRole("link", { name: "Past chat" })).toBeNull()
  })

  it("shows no recent chats before the first", () => {
    render(<LeftSidebar {...baseProps()} />)
    expect(
      screen.queryByRole("navigation", { name: "Recent chats" })
    ).toBeNull()
  })

  it("renders each extra action the same way as New chat", async () => {
    const onPlugins = vi.fn()
    const user = userEvent.setup()
    const actions: SidebarNavAction[] = [
      {
        key: "plugins",
        label: "Plugins",
        icon: UnplugIcon,
        onClick: onPlugins,
      },
    ]

    render(<LeftSidebar {...baseProps()} actions={actions} />)

    const newChat = screen.getByRole("button", { name: "New chat" })
    const plugins = screen.getByRole("button", { name: "Plugins" })
    expect(plugins.getAttribute("data-variant")).toBe(
      newChat.getAttribute("data-variant")
    )
    expect(plugins.className).toBe(newChat.className)
    expect(plugins.querySelector("[data-testid='unplug-icon']")).toBeTruthy()

    await user.click(plugins)
    expect(onPlugins).toHaveBeenCalledOnce()
  })

  it("shows an action's badge next to its label", () => {
    const actions: SidebarNavAction[] = [
      {
        key: "plugins",
        label: "Plugins",
        icon: UnplugIcon,
        badge: <FeatureBadge stage="coming-soon" />,
        onClick: noop,
      },
    ]

    render(<LeftSidebar {...baseProps()} actions={actions} />)

    const badge = screen.getByText("Coming soon")
    expect(badge.closest('[data-slot="badge"]')).toBeTruthy()
    expect(
      screen.getByRole("button", { name: /^Plugins/ }).contains(badge)
    ).toBe(true)
    expect(
      screen.getByRole("button", { name: "New chat" }).textContent
    ).not.toContain("Coming soon")
  })

  it("pins the footer under the sources slot", () => {
    render(<LeftSidebar {...baseProps()} footer={<div>License footer</div>} />)

    expect(screen.getByText("License footer")).toBeTruthy()
  })
})

describe("LeftSidebar, with replies elsewhere", () => {
  it("marks a thread waiting on the user's approval ahead of everything else", () => {
    render(
      <LeftSidebar
        {...baseProps()}
        activeThreadId={1}
        runStates={{
          2: { state: "running" },
          3: { state: "needs-approval" },
        }}
        unreadThreadIds={[4]}
      />
    )

    const chats = screen.getByRole("button", { name: /^Chats/ })
    expect(chats.textContent).toBe("Chats")
    expect(chats.getAttribute("aria-label")).toBe(
      "Chats, 1 reply waiting for your approval"
    )
  })

  it("marks unread replies ahead of others still writing, without a count", () => {
    render(
      <LeftSidebar
        {...baseProps()}
        activeThreadId={1}
        runStates={{
          2: { state: "running" },
          3: { state: "queued", position: 1 },
        }}
        unreadThreadIds={[4, 5]}
      />
    )

    const chats = screen.getByRole("button", { name: /^Chats/ })
    expect(chats.textContent).toBe("Chats")
    expect(chats.getAttribute("aria-label")).toBe("Chats, 2 new replies")
  })

  it("says other threads are writing or waiting once none is unread, without a count", () => {
    render(
      <LeftSidebar
        {...baseProps()}
        activeThreadId={1}
        runStates={{
          1: { state: "running" },
          2: { state: "running" },
          3: { state: "queued", position: 1 },
        }}
        unreadThreadIds={[1]}
      />
    )

    const chats = screen.getByRole("button", { name: /^Chats/ })
    expect(chats.textContent).toBe("Chats")
    expect(chats.getAttribute("aria-label")).toBe(
      "Chats, 2 replies being written"
    )
  })

  it("looks as it always did with nothing running and nothing unread", () => {
    render(<LeftSidebar {...baseProps()} activeThreadId={1} />)

    expect(screen.getByRole("button", { name: "Chats" }).textContent).toBe(
      "Chats"
    )
  })
})

const LINKED_THREAD = {
  id: 3,
  workspace_id: 1,
  title: "Linked chat",
  uses_agent: false,
  created_at: "2026-09-08T00:00:00Z",
  updated_at: "2026-09-08T00:00:00Z",
}

describe("a chat link clicked with Ctrl", () => {
  it("opens the chat in place, since the desktop window opens no other", async () => {
    const onSelectThread = vi.fn()
    const user = userEvent.setup()
    render(
      <LeftSidebar
        {...baseProps()}
        threads={[LINKED_THREAD]}
        onSelectThread={onSelectThread}
      />
    )

    await user.keyboard("{Control>}")
    await user.click(screen.getByRole("link", { name: "Linked chat" }))
    await user.keyboard("{/Control}")
    expect(onSelectThread).toHaveBeenCalledWith(3)
  })
})

describe(
  "a chat link clicked with Ctrl in the Docker image",
  { tags: ["docker"] },
  () => {
    it("is left to the browser, which opens it in a new tab", async () => {
      const onSelectThread = vi.fn()
      const user = userEvent.setup()
      render(
        <LeftSidebar
          {...baseProps()}
          threads={[LINKED_THREAD]}
          onSelectThread={onSelectThread}
        />
      )
      const link = screen.getByRole("link", { name: "Linked chat" })
      let defaultPrevented: boolean | null = null
      link.addEventListener("click", (event) => {
        defaultPrevented = event.defaultPrevented
        // jsdom would follow it; the browser opens a tab instead.
        event.preventDefault()
      })

      await user.keyboard("{Control>}")
      await user.click(link)
      await user.keyboard("{/Control}")
      expect(onSelectThread).not.toHaveBeenCalled()
      expect(defaultPrevented).toBe(false)
    })
  }
)
