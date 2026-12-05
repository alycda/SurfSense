import { createContext, useContext, useRef, type ReactNode } from "react"

import { ResizeHandle } from "@/components/ui/resize-handle"
import { SlideRail } from "@/components/ui/slide-rail"
import { cn } from "@/lib/utils"

import { useLayoutSize } from "./layout-size"
import { useColumnWidths } from "./use-column-widths"
import { useSidebarPeek } from "./use-sidebar-peek"

type Columns = ReturnType<typeof useColumnWidths> & {
  // The side panels float over the chat; which one is in, if any.
  compact: boolean
  drawer: "sidebar" | "rightPanel" | null
}

const ColumnsContext = createContext<Columns | null>(null)

function useColumns(): Columns {
  const columns = useContext(ColumnsContext)
  if (!columns) throw new Error("A dashboard column outside DashboardColumns")
  return columns
}

/**
 * The dashboard's section, which holds the widths of its resizable columns.
 * Only the parts below that read a width render when it changes, so a drag of
 * an edge renders the edges and the column boxes, never what is inside them.
 * Compact, an open column floats over the chat, and `onDismiss` asks to close it.
 */
export function DashboardColumns({
  sidebarOpen,
  sidebarWide,
  rightPanelOpen,
  rightPanelWide,
  detailOpen = false,
  onDismiss,
  children,
}: {
  sidebarOpen: boolean
  // Showing a source preview.
  sidebarWide: boolean
  rightPanelOpen: boolean
  // Showing an inspected citation or artifact.
  rightPanelWide: boolean
  // A wide window's own pane for what is inspected, beside the right panel.
  detailOpen?: boolean
  onDismiss?: () => void
  children: ReactNode
}) {
  const sectionRef = useRef<HTMLElement>(null)
  const compact = useLayoutSize() === "compact"
  const widths = useColumnWidths(sectionRef, {
    // Floating, a column takes no width from the chat.
    sidebarOpen: sidebarOpen && !compact,
    sidebarWide,
    rightPanelOpen: rightPanelOpen && !compact,
    rightPanelWide,
    detailOpen: detailOpen && !compact,
  })
  const drawer = !compact
    ? null
    : sidebarOpen
      ? "sidebar"
      : rightPanelOpen
        ? "rightPanel"
        : null
  return (
    <section
      ref={sectionRef}
      // Clip, not hidden: a hidden box can still be scrolled from code, and
      // PDF.js scrolls the nearest positioned box when its page fits.
      className={cn(
        "relative flex min-h-0 min-w-0 overflow-clip bg-background",
        !compact && "my-(--columns-gap) mr-2 rounded-[16px] border shadow-sm"
      )}
    >
      <ColumnsContext.Provider value={{ ...widths, compact, drawer }}>
        {children}
      </ColumnsContext.Provider>
      {compact ? (
        <div
          data-slot="drawer-scrim"
          aria-hidden
          className={cn(
            "absolute inset-0 z-20 bg-black/30 transition-opacity duration-200 motion-reduce:transition-none dark:bg-black/50",
            drawer === null && "pointer-events-none opacity-0"
          )}
          onClick={onDismiss}
        />
      ) : null}
    </section>
  )
}

/** The left column's box, as wide as the sidebar is now. */
export function SidebarColumn({
  id,
  peekable = false,
  children,
}: {
  id: string
  // Hidden, it floats in at the left edge. The startup frame has nothing to press.
  peekable?: boolean
  children: ReactNode
}) {
  const columns = useColumns()
  const { open, width } = columns.sidebar
  const { compact } = columns
  const floatedIn = columns.drawer === "sidebar"
  const panelRef = useRef<HTMLDivElement>(null)
  // A touch screen has no pointer to rest at the edge: compact, only its toggle floats it in.
  const canPeek = !open && peekable && !compact
  const { peeking, edgeProps } = useSidebarPeek(panelRef, canPeek)
  const shown = open || peeking || floatedIn
  return (
    <div
      id={id}
      className={cn(
        "flex h-full min-h-0 flex-col transition-[width,min-width] duration-240 ease-in-out motion-reduce:transition-none",
        open ? "min-w-68" : "min-w-0",
        !columns.animate && "transition-none"
      )}
      style={{ width: open ? width : 0 }}
    >
      {/* One box in every state, so the sidebar inside keeps its scroll and dialogs. */}
      <div
        ref={panelRef}
        inert={!shown || undefined}
        data-drawer={floatedIn ? "sidebar" : undefined}
        className={cn(
          "flex min-h-0 flex-col",
          open
            ? "h-full"
            : "absolute z-30 overflow-hidden bg-background shadow-lg shadow-black/10 transition-transform duration-200 ease-out motion-reduce:transition-none dark:shadow-black/50",
          !open &&
            (compact
              ? // Beside the workspace rail, which floats in with it.
                "inset-y-0 left-14 max-w-[calc(100%-3.5rem)] border-r"
              : // The section's own 16 px corners; dark needs a deeper shadow to show.
                "inset-y-2 left-2 rounded-[16px] border [&_aside]:border-r-0"),
          !shown &&
            (compact
              ? "-translate-x-[calc(100%+3.5rem)] shadow-none"
              : "-translate-x-[calc(100%+1rem)]")
        )}
        style={open ? undefined : { width }}
      >
        {children}
      </div>
      {canPeek ? (
        <>
          {/* The chat's left edge, and the window's: the far side of the rail. */}
          <div {...edgeProps} className="absolute inset-y-0 left-0 z-20 w-2" />
          <div {...edgeProps} className="fixed inset-y-0 left-0 z-20 w-2" />
        </>
      ) : null}
    </div>
  )
}

/** The chat's column, which takes what the other two leave. */
export function ChatColumn({ children }: { children: ReactNode }) {
  const { compact, drawer } = useColumns()
  return (
    <div
      data-slot="chat-column"
      // Under a floated panel and its scrim, it takes no focus.
      inert={drawer !== null || undefined}
      className={cn(
        "flex min-h-0 flex-1 flex-col",
        compact ? "min-w-0" : "min-w-130"
      )}
    >
      {children}
    </div>
  )
}

/** The draggable edge of the sidebar, of the right panel, or of the pane beside it. */
export function ColumnEdge({
  column,
  label,
  controls,
}: {
  column: "sidebar" | "rightPanel" | "detail"
  label: string
  controls: string
}) {
  const columns = useColumns()
  // A floating panel has no edge between it and the chat.
  if (columns.compact) return null
  return (
    <ResizeHandle
      side={column === "sidebar" ? "start" : "end"}
      label={label}
      controls={controls}
      {...columns[column].edge}
    />
  )
}

/** The pane a wide window gives what is inspected, between the chat and the right panel. */
export function DetailRail({
  open,
  children,
}: {
  open: boolean
  children: ReactNode
}) {
  const columns = useColumns()
  return (
    <SlideRail
      open={open}
      side="end"
      width={columns.detail.width}
      animate={columns.animate}
    >
      {children}
    </SlideRail>
  )
}

/** The right panel's rail, as wide as the panel is now. */
export function RightPanelRail({
  open,
  children,
}: {
  open: boolean
  children: ReactNode
}) {
  const columns = useColumns()
  return (
    <SlideRail
      open={open}
      side="end"
      width={columns.rightPanel.width}
      animate={columns.animate}
      floating={columns.compact}
    >
      {children}
    </SlideRail>
  )
}
