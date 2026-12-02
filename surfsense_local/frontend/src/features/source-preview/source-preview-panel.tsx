import { useState } from "react"

import { Button } from "@/components/ui/button"
import { DetailPanel } from "@/components/ui/detail-panel"
import type { WorkspaceDocument } from "@/features/sources/api"
import { originalDocumentUrl } from "@/features/sources/api"
import {
  NoteEditorDialog,
  type NoteActions,
} from "@/features/sources/note-editor-dialog"
import { intl } from "@/i18n/intl"
import { getFileViewer } from "@/features/file-viewers/registry"
import { downloadsOriginals } from "@/features/sources/download-original"

import { NotePreview } from "./note-preview"

const HEADER_BUTTON = "h-6 px-1.5 text-[11px]"

export function SourcePreviewPanel({
  workspaceId,
  document,
  notes,
  onOpen,
  onClose,
}: {
  workspaceId: number
  document: WorkspaceDocument
  // Reads a note, and edits it from the header; without it notes don't show.
  notes?: NoteActions
  onOpen: () => void
  onClose: () => void
}) {
  const [actionsContainer, setActionsContainer] =
    useState<HTMLDivElement | null>(null)
  const [editing, setEditing] = useState(false)
  const isNote = document.document_type === "NOTE"
  const Viewer = isNote ? null : getFileViewer(document.mime_type)
  const mimeType = document.mime_type
  if (isNote ? !notes : !Viewer || !mimeType) return null

  return (
    <DetailPanel
      title={document.title}
      titleClassName="select-none"
      ariaLabel={intl.formatMessage({
        id: "source_preview_panel_aria",
        defaultMessage: "Source preview",
      })}
      closeLabel={intl.formatMessage({
        id: "source_preview_panel_close_aria",
        defaultMessage: "Close source preview",
      })}
      onClose={onClose}
      side="left"
      flush
      actions={
        <>
          <div ref={setActionsContainer} className="flex items-center gap-1" />
          {isNote ? (
            <Button
              variant="default"
              size="sm"
              className={HEADER_BUTTON}
              onClick={() => setEditing(true)}
            >
              {intl.formatMessage({
                id: "source_preview_panel_edit_note_button",
                defaultMessage: "Edit note",
              })}
            </Button>
          ) : (
            <Button
              variant="default"
              size="sm"
              className={HEADER_BUTTON}
              onClick={onOpen}
            >
              {downloadsOriginals()
                ? intl.formatMessage({
                    id: "source_preview_panel_download_file_button",
                    defaultMessage: "Download file",
                  })
                : intl.formatMessage({
                    id: "source_preview_panel_open_file_button",
                    defaultMessage: "Open file",
                  })}
            </Button>
          )}
        </>
      }
    >
      <div className="h-full overflow-hidden">
        <div className="h-full">
          {isNote && notes ? (
            <NotePreview
              documentId={document.id}
              version={document.updated_at}
              load={notes.load}
            />
          ) : Viewer && mimeType ? (
            // getFileViewer returns a stable registry reference.
            // eslint-disable-next-line react-hooks/static-components
            <Viewer
              url={originalDocumentUrl(workspaceId, document.id)}
              mimeType={mimeType}
              sizeBytes={null}
              title={document.title}
              actionsContainer={actionsContainer}
            />
          ) : null}
        </div>
      </div>
      {isNote && notes ? (
        <NoteEditorDialog
          target={{ documentId: document.id }}
          open={editing}
          notes={notes}
          onOpenChange={setEditing}
          onOpenChangeComplete={() => undefined}
        />
      ) : null}
    </DetailPanel>
  )
}
