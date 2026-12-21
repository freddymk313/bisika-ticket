"use client"

import * as React from "react"
import { ArrowUpRight, AlertTriangle, BusFront } from "lucide-react"
import type { OperationalAlert as OperationalAlertType } from "@/lib/mock/dashboard"
import { cn } from "@/lib/utils"

interface OperationalAlertCardProps {
  alert: OperationalAlertType
  onSelect: (alert: OperationalAlertType) => void
}

export function OperationalAlertCard({
  alert,
  onSelect,
}: OperationalAlertCardProps) {
  const isDepartureReady = alert.type === "departure_ready"
  const Icon = isDepartureReady ? BusFront : AlertTriangle

  return (
    <button
      type="button"
      onClick={() => onSelect(alert)}
      className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:border-primary/30 hover:bg-card/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="flex min-w-0 items-center gap-3.5">
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl",
            isDepartureReady
              ? "bg-brand-orange/15 text-brand-orange"
              : "bg-destructive/10 text-destructive"
          )}
        >
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate font-heading text-sm font-semibold text-foreground">
            {alert.title}
          </p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {alert.subtitle}
          </p>
          <p className="mt-1 truncate text-[11px] text-muted-foreground/85 tabular-nums">
            {alert.meta}
          </p>
        </div>
      </div>

      <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors group-hover:border-primary/30 group-hover:text-primary">
        <ArrowUpRight className="size-4" />
      </div>
    </button>
  )
}
