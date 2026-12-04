import type { ComponentType } from "react"

import { NotebookViewer } from "@/features/notebooks/view/notebook-viewer"
import { QuartoViewer } from "@/features/notebooks/view/quarto-viewer"

import { MarkdownViewer } from "./markdown-viewer"
import { PdfViewer } from "./pdf-viewer"

export type FileViewerProps = {
  url: string
  mimeType: string
  sizeBytes: number | null
  title: string
  actionsContainer: HTMLElement | null
  /** Hands the file to the OS app, or downloads it in Docker. */
  onOpen: () => void
}

const FILE_VIEWERS: Record<string, ComponentType<FileViewerProps>> = {
  "application/pdf": PdfViewer,
  "text/markdown": MarkdownViewer,
  // Notebooks: types the upload assigns (backend notebooks/formats.py).
  "application/x-ipynb+json": NotebookViewer,
  "text/x-pluto": NotebookViewer,
  "text/x-marimo": NotebookViewer,
  "text/x-quarto": QuartoViewer,
  "text/x-livebook": MarkdownViewer,
}

export function getFileViewer(
  mimeType: string | null
): ComponentType<FileViewerProps> | null {
  return mimeType ? (FILE_VIEWERS[mimeType] ?? null) : null
}
