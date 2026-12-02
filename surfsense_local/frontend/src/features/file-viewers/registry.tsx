import type { ComponentType } from "react"

import { CsvViewer } from "./csv-viewer"
import { ImageViewer } from "./image-viewer"
import { MarkdownViewer } from "./markdown-viewer"
import { PdfViewer } from "./pdf-viewer"
import { PlainTextViewer } from "./plain-text-viewer"

export type FileViewerProps = {
  url: string
  mimeType: string
  sizeBytes: number | null
  title: string
  actionsContainer: HTMLElement | null
}

// TIFF is left out: Chromium draws none. Office files and HTML wait for
// their Studio viewers to be ported (docs/proposals/source-preview.md).
const FILE_VIEWERS: Record<string, ComponentType<FileViewerProps>> = {
  "application/pdf": PdfViewer,
  "text/plain": PlainTextViewer,
  "text/markdown": MarkdownViewer,
  "text/csv": CsvViewer,
  "image/png": ImageViewer,
  "image/jpeg": ImageViewer,
  "image/webp": ImageViewer,
  "image/bmp": ImageViewer,
}

export function getFileViewer(
  mimeType: string | null
): ComponentType<FileViewerProps> | null {
  return mimeType ? (FILE_VIEWERS[mimeType] ?? null) : null
}
