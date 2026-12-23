import * as React from "react"
import { ArrowUp } from "lucide-react"
import { cn } from "@/lib/utils"

interface KpiCardProps {
  title: string
  value?: string | number
  secondaryValue?: string
  delta?: string
  deltaTone?: "positive" | "warning" | "neutral"
  icon: React.ComponentType<{ className?: string }>
  iconTone: "navy" | "orange" | "green"
  className?: string
}

const ICON_TONE_CLASSES: Record<KpiCardProps["iconTone"], string> = {
  navy: "bg-brand-navy text-white",
  orange: "bg-brand-orange text-white",
  green: "bg-brand-green text-white",
}

const DELTA_TONE_CLASSES: Record<
  NonNullable<KpiCardProps["deltaTone"]>,
  string
> = {
  positive: "text-emerald-600",
  warning: "text-amber-700",
  neutral: "text-muted-foreground",
}

export function KpiCard({
  title,
  value,
  secondaryValue,
  delta,
  deltaTone = "positive",
  icon: Icon,
  iconTone,
  className,
}: KpiCardProps) {
  return (
    <div
      className={cn(
        "flex h-full min-w-0 items-center gap-4 rounded-xl border border-border bg-card py-5 md:py-7 px-5 shadow-[0_1px_2px_rgba(11,45,91,0.04)]",
        className
      )}
    >
      <div
        className={cn(
          "flex size-12 shrink-0 items-center justify-center rounded-full",
          ICON_TONE_CLASSES[iconTone]
        )}
      >
        <Icon className="size-5" />
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="truncate text-xs font-medium text-muted-foreground">
          {title}
        </p>

        <div className="flex items-baseline gap-2">
          <span className="truncate font-heading text-2xl font-bold tracking-tight text-brand-navy tabular-nums">
            {typeof value === "number"
              ? new Intl.NumberFormat("fr-FR").format(value)
              : value}
          </span>
        </div>

        {secondaryValue && (
          <p className="text-xs font-medium text-muted-foreground tabular-nums">
            {secondaryValue}
          </p>
        )}

        {delta && (
          <div
            className={cn(
              "mt-0.5 inline-flex items-center gap-1 text-xs font-medium tabular-nums",
              DELTA_TONE_CLASSES[deltaTone]
            )}
          >
            {deltaTone === "positive" && (
              <ArrowUp className="size-3 shrink-0" />
            )}
            <span className="truncate">{delta}</span>
          </div>
        )}
      </div>
    </div>
  )
}
