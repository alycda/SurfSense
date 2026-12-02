import { useRef, useState, type SubmitEvent } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { intl } from "@/i18n/intl"

import type { ChatThread } from "./api"

export function RenameChatDialog({
  open,
  thread,
  onOpenChange,
  onOpenChangeComplete,
  onRename,
}: {
  open: boolean
  thread: ChatThread
  onOpenChange: (open: boolean) => void
  onOpenChangeComplete: (open: boolean) => void
  onRename: (id: number, title: string) => Promise<boolean>
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState(
    thread.title ||
      intl.formatMessage({
        id: "chat_rename_dialog_untitled_label",
        defaultMessage: "New chat",
      })
  )
  const [isSubmitting, setIsSubmitting] = useState(false)

  const submit = async (event: SubmitEvent) => {
    event.preventDefault()
    const normalized = title.trim()
    if (!normalized) return

    setIsSubmitting(true)
    if (await onRename(thread.id, normalized)) onOpenChange(false)
    setIsSubmitting(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <DialogContent
        className="select-none"
        initialFocus={() => {
          inputRef.current?.select()
          return inputRef.current
        }}
      >
        <form onSubmit={(event) => void submit(event)}>
          <DialogHeader>
            <DialogTitle>
              {intl.formatMessage({
                id: "chat_rename_dialog_title",
                defaultMessage: "Rename chat",
              })}
            </DialogTitle>
            <DialogDescription>
              {intl.formatMessage({
                id: "chat_rename_dialog_body",
                defaultMessage:
                  "Choose a short name that identifies this conversation.",
              })}
            </DialogDescription>
          </DialogHeader>
          <Input
            ref={inputRef}
            className="my-4"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-label={intl.formatMessage({
              id: "chat_rename_dialog_name_aria",
              defaultMessage: "Chat name",
            })}
            maxLength={200}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {intl.formatMessage({
                id: "chat_rename_dialog_cancel_button",
                defaultMessage: "Cancel",
              })}
            </Button>
            <Button type="submit" disabled={!title.trim() || isSubmitting}>
              {isSubmitting
                ? intl.formatMessage({
                    id: "chat_rename_dialog_saving_status",
                    defaultMessage: "Saving...",
                  })
                : intl.formatMessage({
                    id: "chat_rename_dialog_rename_button",
                    defaultMessage: "Rename",
                  })}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
