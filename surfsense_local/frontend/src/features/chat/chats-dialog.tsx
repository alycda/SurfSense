import { memo, useRef, useState, type ComponentProps } from "react"

import { PencilEdit02Icon, SearchIcon, XIcon } from "@/components/ui/icons"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { ScrollFade } from "@/components/ui/scroll-fade"
import { SkeletonSlabs } from "@/components/ui/skeleton"
import { intl } from "@/i18n/intl"

import type { ChatThread } from "./api"
import { ChatRows } from "./chat-rows"
import type { RunState } from "./runs/run-store"

const NO_RUNS: Record<number, RunState> = {}
const NO_UNREAD: number[] = []

// Every chat in the workspace, searchable, opened from the "Chats" row in the
// left sidebar, which lists only the latest. Selecting or starting a chat here
// closes the dialog. Memoized, and its rows are built only while it is open:
// closed, it sits in the sidebar unseen.
export const ChatsDialog = memo(function ChatsDialog({
  open,
  onOpenChange,
  threads,
  activeThreadId,
  autoNamingThreadId,
  animatingTitleThreadId,
  isLoading,
  onSelect,
  onNewChat,
  onRename,
  onDelete,
  onTitleAnimationComplete,
  runStates = NO_RUNS,
  unreadThreadIds = NO_UNREAD,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  threads: ChatThread[]
  activeThreadId: number | null
  autoNamingThreadId: number | null
  animatingTitleThreadId: number | null
  isLoading: boolean
  onSelect: (id: number) => void
  onNewChat: () => void
  onRename: (id: number, title: string) => Promise<boolean>
  onDelete: (id: number) => Promise<void>
  onTitleAnimationComplete: () => void
  // Threads with a reply being written or waiting for the local runtime.
  runStates?: Record<number, RunState>
  // Threads whose reply finished while another was open, not yet opened.
  unreadThreadIds?: number[]
}) {
  const [query, setQuery] = useState("")
  const searchRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        onOpenChangeComplete={(open) => {
          if (!open) setQuery("")
        }}
      >
        <DialogContent
          className="select-none sm:max-w-3xl"
          initialFocus={searchRef}
        >
          <DialogHeader>
            <DialogTitle className="text-xl">
              {intl.formatMessage({
                id: "chat_chats_dialog_title",
                defaultMessage: "Chats",
              })}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {intl.formatMessage({
                id: "chat_chats_dialog_body",
                defaultMessage: "Every chat in this workspace.",
              })}
            </DialogDescription>
          </DialogHeader>
          <InputGroup className="mt-4 h-10 border-0">
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
            <InputGroupInput
              ref={searchRef}
              type="search"
              value={query}
              placeholder={intl.formatMessage({
                id: "chat_chats_dialog_search_placeholder",
                defaultMessage: "Search chats",
              })}
              aria-label={intl.formatMessage({
                id: "chat_chats_dialog_search_aria",
                defaultMessage: "Search chats",
              })}
              // The clear button below replaces the browser's own.
              className="[&::-webkit-search-cancel-button]:appearance-none"
              onChange={(event) => setQuery(event.target.value)}
            />
            {query ? (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  size="icon-xs"
                  aria-label={intl.formatMessage({
                    id: "chat_chats_dialog_search_clear_aria",
                    defaultMessage: "Clear search",
                  })}
                  onClick={() => {
                    setQuery("")
                    searchRef.current?.focus()
                  }}
                >
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            ) : null}
          </InputGroup>
          <ScrollFade
            className="h-128 min-w-0"
            viewportClassName="overflow-x-hidden"
          >
            <ChatList
              threads={threads}
              query={query}
              isLoading={isLoading}
              activeThreadId={activeThreadId}
              autoNamingThreadId={autoNamingThreadId}
              animatingTitleThreadId={animatingTitleThreadId}
              runStates={runStates}
              unreadThreadIds={unreadThreadIds}
              onSelect={(threadId) => {
                onSelect(threadId)
                onOpenChange(false)
              }}
              onRename={onRename}
              onDelete={onDelete}
              onTitleAnimationComplete={onTitleAnimationComplete}
            />
          </ScrollFade>
          <DialogFooter className="-mt-4">
            <Button
              static
              type="button"
              variant="ghost"
              className="w-full justify-start px-2"
              onClick={() => {
                onOpenChange(false)
                onNewChat()
              }}
            >
              <PencilEdit02Icon />
              {intl.formatMessage({
                id: "chat_chats_dialog_new_chat_button",
                defaultMessage: "New chat",
              })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
})

/** Every thread, or those whose title matches the search. */
function ChatList({
  threads,
  query,
  isLoading,
  ...rows
}: Omit<ComponentProps<typeof ChatRows>, "compact"> & {
  query: string
  isLoading: boolean
}) {
  const needle = query.trim().toLowerCase()
  const untitled = intl.formatMessage({
    id: "chat_chats_dialog_untitled_label",
    defaultMessage: "New chat",
  })
  const visibleThreads = needle
    ? threads.filter((thread) =>
        (thread.title || untitled).toLowerCase().includes(needle)
      )
    : threads

  return (
    <div className="flex w-full max-w-full min-w-0 flex-col pr-1">
      {isLoading ? <SkeletonSlabs /> : null}
      {!isLoading && visibleThreads.length === 0 ? (
        <p className="px-2 py-1 text-sm text-muted-foreground select-none">
          {needle
            ? intl.formatMessage({
                id: "chat_chats_dialog_no_match_empty",
                defaultMessage: "No chats match your search",
              })
            : intl.formatMessage({
                id: "chat_chats_dialog_empty",
                defaultMessage: "Start a conversation to see it here",
              })}
        </p>
      ) : null}
      <ChatRows threads={visibleThreads} {...rows} />
    </div>
  )
}
