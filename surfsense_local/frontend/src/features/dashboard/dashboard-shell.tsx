import type { ComponentProps, ReactNode } from "react"

import { cn } from "@/lib/utils"

import { useLayoutSize } from "./layout-size"

/**
 * The window's grid: the workspace rail, then the columns. Shared with the
 * startup frame, so the dashboard's first frame lands on the frame's lines.
 * Compact, the columns take the whole window and the rail floats.
 */
export function DashboardShell({
  className,
  ...props
}: ComponentProps<"main">) {
  const compact = useLayoutSize() === "compact"
  return (
    <main
      className={cn(
        "group/shell relative grid h-full overflow-hidden bg-app-shell",
        compact
          ? "grid-cols-[minmax(0,1fr)]"
          : "min-w-292 grid-cols-[56px_minmax(0,1fr)]",
        className
      )}
      {...props}
    />
  )
}

/**
 * The workspace rail's place in the shell. Compact, it has no column: it
 * slides in beside the sidebar's drawer and leaves with it.
 */
export function ShellRail({ children }: { children?: ReactNode }) {
  const compact = useLayoutSize() === "compact"
  return (
    <div
      className={
        compact
          ? "invisible absolute inset-y-0 left-0 z-40 w-14 -translate-x-full transition-[translate,visibility] duration-200 ease-out group-has-data-[drawer=sidebar]/shell:visible group-has-data-[drawer=sidebar]/shell:translate-x-0 motion-reduce:transition-none"
          : "contents"
      }
    >
      {children}
    </div>
  )
}
