import { describe, expect, it } from "vitest"

import { getFileViewer } from "./registry"

describe("source file viewers", () => {
  it("provides viewers for PDF, text and images, and leaves the rest native", () => {
    for (const mimeType of [
      "application/pdf",
      "text/plain",
      "text/markdown",
      "text/csv",
      "image/png",
      "image/jpeg",
    ]) {
      expect(getFileViewer(mimeType)).not.toBeNull()
    }
    // TIFF: Chromium draws none. Word: its Studio viewer is not ported yet.
    expect(getFileViewer("image/tiff")).toBeNull()
    expect(
      getFileViewer(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      )
    ).toBeNull()
    expect(getFileViewer(null)).toBeNull()
  })

  it("previews no recording until an audio viewer exists", () => {
    for (const mimeType of [
      "audio/wav",
      "audio/mpeg",
      "audio/flac",
      "audio/ogg",
    ]) {
      expect(getFileViewer(mimeType)).toBeNull()
    }
  })
})
