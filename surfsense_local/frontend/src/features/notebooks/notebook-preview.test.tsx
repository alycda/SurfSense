/// <reference types="node" />
import { readFileSync } from "node:fs"
import { join } from "node:path"

import { afterEach, describe, expect, it, vi } from "vitest"
import { cleanup, screen, waitFor } from "@testing-library/react"

import { SourcePreviewPanel } from "@/features/source-preview/source-preview-panel"
import { render } from "@/test-utils"

import { MAX_NOTEBOOK_PREVIEW_BYTES } from "./view/notebook-viewer"

const FIXTURES = join(process.cwd(), "../backend/tests/fixtures/notebooks")
const fixture = (name: string) => readFileSync(join(FIXTURES, name), "utf8")

function preview(title: string, mimeType: string, body: string) {
  const fetchMock = vi.fn<(input: RequestInfo | URL) => Promise<Response>>(
    async () => new Response(body, { status: 200 })
  )
  vi.stubGlobal("fetch", fetchMock)
  const view = render(
    <SourcePreviewPanel
      workspaceId={1}
      document={{
        id: 3,
        title,
        document_type: "FILE",
        mime_type: mimeType,
        status: "ready",
        error_message: null,
        created_at: "2026-12-04T00:00:00Z",
        updated_at: "2026-12-04T00:00:00Z",
        folder_id: 1,
      }}
      onOpen={vi.fn()}
      onClose={vi.fn()}
    />
  )
  return { ...view, fetchMock }
}

const cellLanguages = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-cell-language]")].map((cell) =>
    cell.getAttribute("data-cell-language")
  )

function kernelNotebook(language: string) {
  return JSON.stringify({
    nbformat: 4,
    metadata: { kernelspec: { language } },
    cells: [{ cell_type: "code", source: "main = 1", outputs: [] }],
  })
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe("previewing a notebook", () => {
  it("shows its cells and stored outputs, and fetches only the file", async () => {
    const { container, fetchMock } = preview(
      "week3.ipynb",
      "application/x-ipynb+json",
      fixture("ijulia.ipynb")
    )

    expect(await screen.findByRole("heading", { name: "Week 3" })).toBeTruthy()
    expect(screen.getByText("42")).toBeTruthy()
    expect(
      container.querySelector('img[src^="data:image/png;base64,"]')
    ).not.toBeNull()
    expect(screen.getByText(/integer division error/)).toBeTruthy()
    expect(container.textContent).not.toContain("\u001b[")
    expect(cellLanguages(container)).toEqual([
      "markdown",
      "julia",
      "julia",
      "julia",
    ])
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("shows sanitized HTML, an image for script-only HTML, and a placeholder for a widget", async () => {
    const { container } = preview(
      "outputs.ipynb",
      "application/x-ipynb+json",
      fixture("outputs.ipynb")
    )

    expect(await screen.findByRole("table")).toBeTruthy()
    expect(container.querySelector("script")).toBeNull()
    expect(container.textContent).not.toContain("vertical-align")
    expect(
      container.querySelectorAll('img[src^="data:image/png"]')
    ).toHaveLength(1)
    expect(screen.getByText("Interactive output not shown")).toBeTruthy()
    expect((window as { ran?: boolean }).ran).toBeUndefined()
  })

  it.each([
    ["haskell", "haskell"],
    ["rust", "rust"],
    ["nix", "nix"],
    ["dart", "dart"],
    ["typescript", "typescript"],
    ["brainfudge", "brainfudge"],
  ])("highlights a %s kernel's cells as %s", async (kernel, language) => {
    const { container } = preview(
      "k.ipynb",
      "application/x-ipynb+json",
      kernelNotebook(kernel)
    )

    await waitFor(() => expect(cellLanguages(container)).toEqual([language]))
    // What the highlighter was handed, not only what the reader decided.
    expect(
      container
        .querySelector('[data-streamdown="code-block"]')
        ?.getAttribute("data-language")
    ).toBe(language)
    expect(screen.getByText(/main = 1/)).toBeTruthy()
  })

  it("reads Pluto and marimo as cells, and says they keep no outputs", async () => {
    const pluto = preview("day1.jl", "text/x-pluto", fixture("day1.jl"))
    expect(await screen.findByRole("heading", { name: "Day 1" })).toBeTruthy()
    expect(screen.getByText(/computed when it runs/)).toBeTruthy()
    expect(cellLanguages(pluto.container)).toEqual([
      "markdown",
      "julia",
      "julia",
    ])
    cleanup()

    const marimo = preview("explore.py", "text/x-marimo", fixture("explore.py"))
    expect(
      await screen.findByRole("heading", { name: "Exploring" })
    ).toBeTruthy()
    expect(cellLanguages(marimo.container)).toEqual([
      "python",
      "markdown",
      "python",
    ])
  })

  it("renders Quarto as Markdown with its options, and suggests .ipynb for outputs", async () => {
    preview("week3.qmd", "text/x-quarto", fixture("week3.qmd"))

    expect(await screen.findByRole("heading", { name: "Loops" })).toBeTruthy()
    expect(screen.getByText(/render it to \.ipynb in Quarto/)).toBeTruthy()
    expect(screen.getByText("Week 3")).toBeTruthy()
    expect(document.body.textContent).toContain("#| label: fig-sum")
    expect(document.body.textContent).not.toContain("{julia}")
  })

  it("renders Livebook as Markdown", async () => {
    preview("intro.livemd", "text/x-livebook", fixture("intro.livemd"))

    expect(await screen.findByRole("heading", { name: "Intro" })).toBeTruthy()
    expect(document.body.textContent).toContain("Enum.sum([1, 2, 3])")
  })

  it("offers the file instead of rendering a notebook over the cap", async () => {
    preview(
      "huge.ipynb",
      "application/x-ipynb+json",
      "a".repeat(MAX_NOTEBOOK_PREVIEW_BYTES + 1)
    )

    expect(
      await screen.findByText("This file is too large to preview")
    ).toBeTruthy()
  })
})

describe("a notebook preview in the Docker image", { tags: ["docker"] }, () => {
  it("offers a download for a notebook too large to preview", async () => {
    preview(
      "huge.ipynb",
      "application/x-ipynb+json",
      "a".repeat(MAX_NOTEBOOK_PREVIEW_BYTES + 1)
    )

    expect(
      await screen.findByText("This file is too large to preview")
    ).toBeTruthy()
    expect(
      screen.getAllByRole("button", { name: "Download file" })
    ).toHaveLength(2)
    expect(screen.queryByRole("button", { name: "Open file" })).toBeNull()
  })
})
