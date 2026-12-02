const RECENT_CHATS_KEY = "surfsense:recent-chats:v1"

/** Whether the sidebar's recent chats are unfolded; they are by default. */
export function readRecentChatsOpen() {
  try {
    return localStorage.getItem(RECENT_CHATS_KEY) !== "collapsed"
  } catch {
    return true
  }
}

export function writeRecentChatsOpen(open: boolean) {
  try {
    localStorage.setItem(RECENT_CHATS_KEY, open ? "open" : "collapsed")
  } catch {
    // Private browsing and full disks throw.
  }
}
