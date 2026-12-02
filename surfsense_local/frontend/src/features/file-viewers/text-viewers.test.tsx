import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

import { render } from "@/test-utils"

import { getFileViewer } from "./registry"
import { TEXT_PREVIEW_LIMIT } from "./use-file-text"

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function serve(body: string, status = 200) {
  const fetchMock = vi.fn(async () => new Response(body, { status }))
  vi.stubGlobal("fetch", fetchMock)
  return fetchMock
}

function renderViewer(mimeType: string) {
  const Viewer = getFileViewer(mimeType)
  if (!Viewer) throw new Error(`no viewer for ${mimeType}`)
  return render(
    <Viewer
      url="/workspaces/1/documents/5/original"
      mimeType={mimeType}
      sizeBytes={null}
      title="notes"
      actionsContainer={null}
    />
  )
}

describe("source viewers for text", () => {
  it("shows a text file as written", async () => {
    const fetchMock = serve("line one\n  indented <b>not bold</b>")
    renderViewer("text/plain")

    const text = await screen.findByText(/line one/)
    expect(text.tagName).toBe("PRE")
    expect(text.textContent).toBe("line one\n  indented <b>not bold</b>")
    expect(fetchMock).toHaveBeenCalledWith(
      "/workspaces/1/documents/5/original",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    )
  })

  it("formats Markdown, with no raw HTML and no remote image", async () => {
    serve(
      '# Plan\n\n- **ship** it\n\n<img src="https://tracker.example/p.gif">\n\n![x](https://tracker.example/q.gif)'
    )
    const view = renderViewer("text/markdown")

    expect(await screen.findByRole("heading", { name: "Plan" })).toBeTruthy()
    expect(screen.getByText("ship").getAttribute("data-streamdown")).toBe(
      "strong"
    )
    expect(view.container.querySelector("img[src^='https://']")).toBeNull()
  })

  it("lays out a CSV as a table with its first row as the header", async () => {
    serve('name,amount\n"Smith, J",12\nLee,7\n')
    renderViewer("text/csv")

    expect(
      await screen.findByRole("columnheader", { name: "name" })
    ).toBeTruthy()
    expect(screen.getByRole("cell", { name: "Smith, J" })).toBeTruthy()
    expect(screen.getAllByRole("row")).toHaveLength(3)
  })

  it("shows the start of a long file and says the rest is in the file", async () => {
    serve("a".repeat(TEXT_PREVIEW_LIMIT + 10))
    renderViewer("text/plain")

    expect(
      await screen.findByText(
        "Only the start of this file is shown. Open it to see the rest."
      )
    ).toBeTruthy()
  })

  it("says what failed and reads the file again on Try again", async () => {
    const fetchMock = serve("", 500)
    const user = userEvent.setup()
    renderViewer("text/markdown")

    expect(
      await screen.findByText("Server returned 500 while reading the file")
    ).toBeTruthy()
    fetchMock.mockImplementation(async () => new Response("# Back"))
    await user.click(screen.getByRole("button", { name: "Try again" }))
    expect(await screen.findByRole("heading", { name: "Back" })).toBeTruthy()
  })
})
