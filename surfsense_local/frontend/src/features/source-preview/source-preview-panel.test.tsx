import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { render } from "@/test-utils"

import { SourcePreviewPanel } from "./source-preview-panel"

const NOTE = {
  id: 5,
  title: "paper.pdf",
  document_type: "FILE" as const,
  mime_type: "application/pdf",
  status: "ready" as const,
  error_message: null,
  created_at: "2026-10-04T00:00:00Z",
  updated_at: "2026-10-04T00:00:00Z",
  folder_id: 1,
}

const SAVED_NOTE = {
  ...NOTE,
  id: 6,
  title: "Call notes",
  document_type: "NOTE" as const,
  mime_type: null,
}

function noteActions(content: string) {
  return {
    write: vi.fn(async () => true),
    load: vi.fn(async () => ({ title: "Call notes", content })),
    edit: vi.fn(async () => true),
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("the source preview in the Docker image", { tags: ["docker"] }, () => {
  it("offers the file as a download, since no app here can open it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(new Uint8Array(), { status: 200 }))
    )
    const onOpen = vi.fn()
    const user = userEvent.setup()
    render(
      <SourcePreviewPanel
        workspaceId={1}
        document={NOTE}
        onOpen={onOpen}
        onClose={vi.fn()}
      />
    )

    await user.click(screen.getByRole("button", { name: "Download file" }))

    expect(onOpen).toHaveBeenCalled()
    expect(screen.queryByRole("button", { name: "Open file" })).toBeNull()
  })
})

describe("the source preview of a note", () => {
  it("shows the note as typed, without opening its editor", async () => {
    const notes = noteActions("Ask about **Q3**\nthen <i>follow up</i>")
    render(
      <SourcePreviewPanel
        workspaceId={1}
        document={SAVED_NOTE}
        notes={notes}
        onOpen={vi.fn()}
        onClose={vi.fn()}
      />
    )

    const text = await screen.findByText(/Ask about/)
    expect(text.textContent).toBe("Ask about **Q3**\nthen <i>follow up</i>")
    expect(notes.load).toHaveBeenCalledWith(6)
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(screen.queryByRole("button", { name: "Open file" })).toBeNull()
  })

  it("opens the note's editor from Edit note", async () => {
    const notes = noteActions("Ask about Q3")
    const user = userEvent.setup()
    render(
      <SourcePreviewPanel
        workspaceId={1}
        document={SAVED_NOTE}
        notes={notes}
        onOpen={vi.fn()}
        onClose={vi.fn()}
      />
    )

    await user.click(screen.getByRole("button", { name: "Edit note" }))
    expect(await screen.findByRole("dialog")).toBeTruthy()
  })
})
