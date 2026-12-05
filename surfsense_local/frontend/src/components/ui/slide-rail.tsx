import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

export const MAIN_RAIL_WIDTH = 400
export const DETAIL_RAIL_WIDTH = 560

const RAIL_TWEEN =
  "min-w-0 transition-[width] duration-[240ms] ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none"

function SlideRail({
  open,
  side = "end",
  width,
  animate = true,
  floating = false,
  children,
}: {
  open: boolean
  side?: "start" | "end"
  width: number
  // False while its edge is dragged, so the rail follows the pointer.
  animate?: boolean
  // Over what is beside it instead of taking its width, never wider than its box.
  floating?: boolean
  children: ReactNode
}) {
  const tween = cn(RAIL_TWEEN, !animate && "transition-none")
  if (floating) {
    return (
      <div
        data-slot="slide-rail"
        data-drawer={open ? "rail" : undefined}
        className={cn(
          "absolute inset-y-0 z-30 flex max-w-full flex-col overflow-hidden bg-background shadow-lg shadow-black/10 transition-transform duration-200 ease-out motion-reduce:transition-none dark:shadow-black/50",
          side === "end" ? "right-0" : "left-0",
          !open && (side === "end" ? "translate-x-full" : "-translate-x-full"),
          !open && "shadow-none"
        )}
        style={{ width }}
        inert={!open || undefined}
        aria-hidden={!open || undefined}
      >
        {/* The box the docked rail has too, so its content keeps its place in the tree. */}
        <div className="flex h-full min-h-0 flex-col">{children}</div>
      </div>
    )
  }
  return (
    <div
      data-slot="slide-rail"
      className={cn("h-full min-h-0 shrink-0 overflow-hidden", tween)}
      style={{ width: open ? width : 0 }}
      inert={!open || undefined}
      aria-hidden={!open || undefined}
    >
      <div
        className={cn(
          "flex h-full min-h-0 flex-col",
          tween,
          side === "end" ? "ml-auto" : "mr-auto"
        )}
        style={{ width }}
      >
        {children}
      </div>
    </div>
  )
}

export { SlideRail }
