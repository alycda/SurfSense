import { useId, useMemo, useState, type MouseEvent } from "react"

import {
  CircleAlertIcon,
  ClockIcon,
  EllipsisIcon,
  Loader2Icon,
  PencilIcon,
  Trash2Icon,
} from "@/components/ui/icons"

import { Button, buttonVariants } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Separator } from "@/components/ui/separator"
import { RelativeTime } from "@/components/relative-time"
import { TypewriterText } from "@/components/typewriter-text"
import { chatRouteHash } from "@/features/chat-links/chat-route"
import { CHAT_LINKS_OPEN_IN_NEW_TABS } from "@/features/chat-links/links-open-in-new-tabs"
import { cn } from "@/lib/utils"
import { intl } from "@/i18n/intl"

import type { ChatThread } from "./api"
import { RenameChatDialog } from "./rename-chat-dialog"
import type { RunState } from "./runs/run-store"

// A click the browser should take itself: a new tab or window, in Docker.
function opensElsewhere(event: MouseEvent) {
  return (
    CHAT_LINKS_OPEN_IN_NEW_TABS &&
    (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0)
  )
}

/**
 * Chat rows, each a link to its chat's address, with their status marks and a
 * rename and delete menu. The Chats dialog lists every thread with times; the
 * sidebar lists the latest, `compact`: shorter rows, no times or separators.
 */
export function ChatRows({
  threads,
  activeThreadId,
  autoNamingThreadId,
  animatingTitleThreadId,
  runStates,
  unreadThreadIds,
  compact = false,
  onSelect,
  onRename,
  onDelete,
  onTitleAnimationComplete,
}: {
  threads: ChatThread[]
  activeThreadId: number | null
  autoNamingThreadId: number | null
  animatingTitleThreadId: number | null
  runStates: Record<number, RunState>
  unreadThreadIds: number[]
  compact?: boolean
  onSelect: (id: number) => void
  onRename: (id: number, title: string) => Promise<boolean>
  onDelete: (id: number) => Promise<void>
  onTitleAnimationComplete: () => void
}) {
  // Both lists can show one thread at once; ids must stay unique.
  const idPrefix = useId()
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null)
  const [hoveredId, setHoveredId] = useState<number | null>(null)
  const [renaming, setRenaming] = useState<ChatThread | null>(null)
  const [renameOpen, setRenameOpen] = useState(false)
  const unreadIds = useMemo(() => new Set(unreadThreadIds), [unreadThreadIds])

  // A separator between two rows hides whenever either of its neighbors is
  // open, hovered or has its actions menu open, so the highlighted row reads
  // as one unbroken block instead of being cut by the line above or below it.
  const rowActive = (thread: ChatThread | undefined) =>
    thread != null &&
    (thread.id === activeThreadId ||
      thread.id === hoveredId ||
      thread.id === openDropdownId)

  const untitled = intl.formatMessage({
    id: "chat_chats_dialog_untitled_label",
    defaultMessage: "New chat",
  })

  return (
    <>
      {threads.map((thread, index) => {
        const selected = thread.id === activeThreadId
        const title = thread.title || untitled
        const runState = runStates[thread.id]
        const unread = !runState && unreadIds.has(thread.id)
        const statusId = `${idPrefix}-status-${thread.id}`
        const timeId = `${idPrefix}-time-${thread.id}`
        const describedBy = [
          unread || runState ? statusId : null,
          compact ? null : timeId,
        ]
          .filter(Boolean)
          .join(" ")
        const showSeparator =
          !compact &&
          index > 0 &&
          !rowActive(thread) &&
          !rowActive(threads[index - 1])
        // mouseenter/mouseleave don't bubble from descendants, so both
        // interactive elements in the row report hover explicitly, which also
        // keeps the row's hover state over the absolutely-positioned actions.
        const onRowMouseEnter = () => setHoveredId(thread.id)
        const onRowMouseLeave = () =>
          setHoveredId((current) => (current === thread.id ? null : current))
        return (
          <div
            key={thread.id}
            className="group relative w-full min-w-0 overflow-hidden"
          >
            {index > 0 && !compact ? (
              <Separator
                className={cn(
                  // Inset on both sides: full width plus margins would overflow.
                  "mx-1.5 data-horizontal:w-auto",
                  showSeparator ? "bg-border/60" : "bg-transparent"
                )}
              />
            ) : null}
            <a
              href={chatRouteHash({
                workspaceId: thread.workspace_id,
                threadId: thread.id,
              })}
              className={cn(
                buttonVariants({ variant: "ghost" }),
                "active:bg-accent dark:active:bg-muted",
                "w-full min-w-0 justify-start gap-3 overflow-hidden rounded-lg px-2 text-sm font-normal group-hover:bg-muted dark:group-hover:bg-muted/50",
                compact ? "h-8 py-1" : "h-10 py-2",
                selected &&
                  "bg-sidebar-accent text-foreground group-hover:text-foreground hover:text-foreground",
                openDropdownId === thread.id && "bg-muted dark:bg-muted/50"
              )}
              aria-current={selected ? "page" : undefined}
              // Named by the title alone: read as content, the time runs into
              // it ("Q3 rollup2 weeks ago"). The status and time are
              // descriptions, so a screen reader still hears them.
              aria-label={title}
              aria-describedby={describedBy || undefined}
              // Electron draws no link preview in the corner; neither should Docker's tab.
              draggable={false}
              onClick={(event) => {
                if (opensElsewhere(event)) return
                event.preventDefault()
                onSelect(thread.id)
              }}
              onMouseEnter={onRowMouseEnter}
              onMouseLeave={onRowMouseLeave}
            >
              {unread ? (
                <span className="flex w-3 shrink-0 items-center justify-center">
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full bg-primary"
                  />
                  <span id={statusId} className="sr-only">
                    {intl.formatMessage({
                      id: "chat_chats_dialog_unread_label",
                      defaultMessage: "New reply",
                    })}
                  </span>
                </span>
              ) : runState?.state === "running" ? (
                // Where the unread dot goes, which this reply becomes.
                <span className="flex w-3 shrink-0 items-center justify-center">
                  <Loader2Icon
                    aria-hidden
                    className="size-3 animate-spin text-muted-foreground motion-reduce:animate-none"
                  />
                  <span id={statusId} className="sr-only">
                    {intl.formatMessage({
                      id: "chat_chats_dialog_writing_label",
                      defaultMessage: "Writing a reply",
                    })}
                  </span>
                </span>
              ) : runState?.state === "queued" ? (
                <span className="flex w-3 shrink-0 items-center justify-center">
                  <ClockIcon
                    aria-hidden
                    className="size-3 text-muted-foreground"
                  />
                  <span id={statusId} className="sr-only">
                    {intl.formatMessage(
                      {
                        id: "chat_chats_dialog_waiting_label",
                        defaultMessage:
                          "Waiting for another reply ({position, selectordinal, one {#st} two {#nd} few {#rd} other {#th}} in line)",
                      },
                      { position: runState.position }
                    )}
                  </span>
                </span>
              ) : runState?.state === "needs-approval" ? (
                // The one mark in the accent colour beside unread: it waits on the user.
                <span className="flex w-3 shrink-0 items-center justify-center">
                  <CircleAlertIcon
                    aria-hidden
                    className="size-3 text-primary"
                  />
                  <span id={statusId} className="sr-only">
                    {intl.formatMessage({
                      id: "chat_chats_dialog_needs_approval_label",
                      defaultMessage: "Waiting for your approval",
                    })}
                  </span>
                </span>
              ) : null}
              <span
                className={cn(
                  "chats-dialog-title-fade chats-dialog-title-fade-focus-within min-w-0 flex-1 overflow-hidden text-left whitespace-nowrap",
                  openDropdownId === thread.id &&
                    "chats-dialog-title-fade-actions"
                )}
              >
                <TypewriterText
                  text={title}
                  animate={thread.id === animatingTitleThreadId}
                  onComplete={onTitleAnimationComplete}
                />
              </span>
              {compact ? null : (
                <RelativeTime
                  id={timeId}
                  date={new Date(thread.updated_at)}
                  showTooltip={false}
                  className={cn(
                    "shrink-0 overflow-hidden text-xs text-muted-foreground transition-[opacity,width]",
                    "group-focus-within:w-0 group-focus-within:opacity-0",
                    "group-hover:w-0 group-hover:opacity-0",
                    openDropdownId === thread.id && "w-0 opacity-0"
                  )}
                />
              )}
            </a>
            <div
              className={cn(
                "absolute inset-y-0 right-0 flex items-center rounded-r-lg pr-1",
                compact ? "py-0.5" : "py-1"
              )}
            >
              <DropdownMenu
                open={openDropdownId === thread.id}
                onOpenChange={(open) =>
                  setOpenDropdownId(open ? thread.id : null)
                }
              >
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      size={compact ? "icon-xs" : "icon-sm"}
                      className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-transparent data-popup-open:bg-accent data-popup-open:opacity-100"
                      aria-label={intl.formatMessage(
                        {
                          id: "chat_chats_dialog_row_actions_aria",
                          defaultMessage: "Actions for {title}",
                        },
                        { title }
                      )}
                      onMouseEnter={onRowMouseEnter}
                      onMouseLeave={onRowMouseLeave}
                    >
                      <EllipsisIcon />
                    </Button>
                  }
                />
                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  className="w-36"
                  finalFocus={false}
                >
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      disabled={thread.id === autoNamingThreadId}
                      onClick={() => {
                        setOpenDropdownId(null)
                        setRenaming(thread)
                        setRenameOpen(true)
                      }}
                    >
                      <PencilIcon />
                      {intl.formatMessage({
                        id: "chat_chats_dialog_rename_label",
                        defaultMessage: "Rename",
                      })}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => {
                        setOpenDropdownId(null)
                        void onDelete(thread.id)
                      }}
                    >
                      <Trash2Icon />
                      {intl.formatMessage({
                        id: "chat_chats_dialog_delete_label",
                        defaultMessage: "Delete chat",
                      })}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        )
      })}
      {/* Rendered where the rows are, so inside a dialog Base UI nests it. */}
      {renaming ? (
        <RenameChatDialog
          key={renaming.id}
          open={renameOpen}
          thread={renaming}
          onOpenChange={setRenameOpen}
          onOpenChangeComplete={(open) => {
            if (!open) setRenaming(null)
          }}
          onRename={onRename}
        />
      ) : null}
    </>
  )
}
