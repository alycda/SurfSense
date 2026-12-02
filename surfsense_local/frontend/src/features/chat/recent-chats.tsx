import { useId, useState } from "react"

import { Button } from "@/components/ui/button"
import { ChevronDownIcon } from "@/components/ui/icons"
import { intl } from "@/i18n/intl"
import { cn } from "@/lib/utils"

import type { ChatThread } from "./api"
import { ChatRows } from "./chat-rows"
import { readRecentChatsOpen, writeRecentChatsOpen } from "./recent-chats-open"
import type { RunState } from "./runs/run-store"

// Five rows of 32 px leave the sources most of a 720 px window; the Chats
// dialog holds the rest, with search.
export const RECENT_CHAT_COUNT = 5

/** The workspace's latest chats, in the sidebar above its sources. */
export function RecentChats({
  threads,
  ...rows
}: {
  threads: ChatThread[]
  activeThreadId: number | null
  autoNamingThreadId: number | null
  animatingTitleThreadId: number | null
  runStates: Record<number, RunState>
  unreadThreadIds: number[]
  onSelect: (id: number) => void
  onRename: (id: number, title: string) => Promise<boolean>
  onDelete: (id: number) => Promise<void>
  onTitleAnimationComplete: () => void
}) {
  const [open, setOpen] = useState(readRecentChatsOpen)
  const listId = useId()
  if (threads.length === 0) return null

  return (
    <nav
      aria-label={intl.formatMessage({
        id: "chat_recent_chats_aria",
        defaultMessage: "Recent chats",
      })}
      className="flex shrink-0 flex-col"
    >
      <Button
        variant="bare"
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        className="mb-1 flex min-h-7 items-center gap-1 self-start rounded-md px-1 text-left text-sm font-medium text-muted-foreground hover:text-foreground"
        onClick={() => {
          setOpen(!open)
          writeRecentChatsOpen(!open)
        }}
      >
        {intl.formatMessage({
          id: "chat_recent_chats_title",
          defaultMessage: "Recent",
        })}
        <ChevronDownIcon
          aria-hidden
          className={cn(
            "size-3.5 transition-transform motion-reduce:transition-none",
            !open && "-rotate-90"
          )}
        />
      </Button>
      <div id={listId} hidden={!open} className="flex flex-col">
        <ChatRows
          threads={threads.slice(0, RECENT_CHAT_COUNT)}
          compact
          {...rows}
        />
      </div>
    </nav>
  )
}
