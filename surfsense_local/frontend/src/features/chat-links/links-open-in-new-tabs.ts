import { IN_CONTAINER } from "@/app/in-container"

// Docker's app is a browser tab, where a chat's link can open in another tab.
// Electron's window opens none (it denies every new window), so there a
// modified click opens the chat in place.
export const CHAT_LINKS_OPEN_IN_NEW_TABS = IN_CONTAINER
