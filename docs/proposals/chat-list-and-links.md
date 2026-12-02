---
status: in-progress
code:
  - surfsense_local/frontend/src/features/chat-links/
  - surfsense_local/frontend/src/features/chat/chat-rows.tsx
  - surfsense_local/frontend/src/features/chat/recent-chats.tsx
  - surfsense_local/frontend/src/features/chat/chats-dialog.tsx
  - surfsense_local/frontend/src/features/dashboard/
  - surfsense_local/frontend/src/features/file-viewers/
  - surfsense_local/frontend/src/features/source-preview/
---

# Chats in the sidebar, chat addresses, and previews without editing

> The sidebar lists the workspace's latest chats above its sources. Every chat has an address, `#/workspaces/3/chats/42`, which the window shows and follows, so Back, a bookmark and a new tab in Docker open that chat. Notes, text, Markdown, CSV and images preview read-only in the left column instead of opening an editor or another app.

**Status, 2 Dec 2026:** steps 1 to 3 are built, in one change. Steps 4 and 5 are not.

Three things got in the way of everyday use. The sidebar had no chat list: four rows, then the sources, and every chat behind a "Chats" dialog. Nothing in the app had an address: the open workspace, chat and preview were kept in `localStorage` only, so there was no way to link to a chat or go Back to one. And the only way to read a note was its editor, while a text, Markdown or CSV file opened in another app.

## What changes

| | Before | With this |
|---|---|---|
| Sidebar | New chat, Chats, Plugins, Jobs, then sources | the same rows, then **Recent**: the 5 latest chats, foldable, then sources |
| Chats dialog | every chat, with search | unchanged, and the place to find an older chat |
| A chat row | a button | a link to the chat's address; the same marks, rename and delete |
| The window's address | never changes | `#/workspaces/<id>/chats/<id>`, or `#/workspaces/<id>` for a new chat |
| Back and Forward, a bookmark, a typed address (Docker) | nothing | open that chat, in its workspace |
| Ctrl/Cmd-click or middle-click a chat, in Docker | a plain click | a new browser tab on that chat |
| Click a note's title | nothing | the note, read-only, in the preview; **Edit note** in its header |
| Click a `.txt`, `.md`, `.csv`, `.png`, `.jpg`, `.webp` or `.bmp` source | the OS app, or a download in Docker | a preview |

## Decisions

- **A hash route, not a router.** `#/workspaces/3/chats/42` works unchanged under Electron's `file://` page, Vite's dev server and the Docker image's static server, needs no server route, and never reaches `will-navigate`. The app has one screen with three things to name, so a router library would add a dependency to parse two patterns ([`chat-route.ts`](../../surfsense_local/frontend/src/features/chat-links/chat-route.ts)).
- **The address wins, `localStorage` remembers.** On load an address that names an existing workspace opens it and its chat, over the ones open last, and is remembered as open last. Without an address, the app opens as before. An address naming no workspace is replaced by the open chat's.
- **Pushed, except where Back would lead nowhere.** Opening a chat pushes its address. Leaving a chat that is gone (deleted, or never existed) or the blank new chat that just became a thread replaces the address, so Back never returns to a chat that would bounce the user forward again ([`use-chat-address.ts`](../../surfsense_local/frontend/src/features/chat-links/use-chat-address.ts)). Writing the address with `pushState` fires no `hashchange`, so the app never reads its own write back.
- **Rows are links.** A chat row is an `<a href>` whose plain click opens the chat in place. In Docker a modified click is left to the browser, which opens a tab. Electron denies every new window, so there a modified click opens the chat in place too (`CHAT_LINKS_OPEN_IN_NEW_TABS`, gated on `IN_CONTAINER` per [ADR 0075](../adr/0075-what-differs-in-docker-is-gated-by-one-build-flag-or-the-bridge.md)).
- **Five recent chats, foldable.** Five rows of 32 px leave the sources most of a 720 px window. The fold is remembered in `surfsense:recent-chats:v1`. The rows are the Chats dialog's own ([`chat-rows.tsx`](../../surfsense_local/frontend/src/features/chat/chat-rows.tsx)), compact: no times, no separators. The section hides while a workspace has no chats.
- **Docker gets the most, for now.** Docker's app is a browser tab: the address shows, Back and Forward work, and a bookmark or a new tab opens a chat. Electron's window has no address bar and binds no Back or Forward, so there the address does nothing a user can see yet. Steps 4 and 5 add that.
- **A note previews as typed.** Notes are written in a plain text box, so the preview shows plain text and does not render Markdown. The note's text comes from `GET /documents/{id}`, as its editor reads it, and is read again after an edit. This departs from [source preview](source-preview.md), which left notes out because a note has no file. The objection there was about showing extracted text in place of a user's file. A note's text is the note.
- **Text viewers read the original, not the extracted text.** `.txt`, `.md` and `.csv` are fetched from `/original`, as the PDF viewer is, which is source preview's step 3. Markdown renders through the shared Streamdown setup with the rehype pass for untrusted text: no raw HTML, no remote images. A text is shown up to 1,000,000 characters and a CSV up to 1,000 rows, with a note that the rest is in the file. Images are read into a blob URL. TIFF is left out because Chromium draws none.

## Work

1. The sidebar's recent chats, and chat rows as links. Built.
2. Chat addresses: read on load, written as the open chat changes, followed on `hashchange`. Built.
3. Note, text, Markdown, CSV and image previews. Built.
4. Back and Forward in Electron: the mouse's side buttons (`app-command`), a trackpad swipe on macOS (`swipe`), and Go › Back and Go › Forward in the application menu with ⌘[ and ⌘], each calling the window's `navigationHistory`. Not built.
5. Opening a chat from outside the app in Electron: a `surfsense://` protocol handler, or a "Copy link" that only Docker can make useful. A handler is new attack surface, and the [file agent's product shape](file-agent/06-product-shape.md) leaves it as an open question for the maintainer. Not built.

The source preview in the address (`?source=<id>`) is not part of this. Each workspace's preview stays in `surfsense:source-preview:v1`.

## Not in scope

- DOCX, XLSX, PPTX and HTML previews: source preview's step 2, a port of each Studio viewer.
- Search inside the recent list. The Chats dialog has it.
