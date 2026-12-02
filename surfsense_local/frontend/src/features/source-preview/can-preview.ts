import { getFileViewer } from "@/features/file-viewers/registry"
import type { WorkspaceDocument } from "@/features/sources/api"

/** Whether a source opens in the preview: every note, and a file with a viewer. */
export function canPreview(
  document: Pick<WorkspaceDocument, "document_type" | "mime_type">
) {
  return (
    document.document_type === "NOTE" ||
    (document.document_type === "FILE" &&
      getFileViewer(document.mime_type) !== null)
  )
}
