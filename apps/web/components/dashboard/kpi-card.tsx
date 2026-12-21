import * as React from "react"
import { cn } from "@/lib/utils"

interface KpiCardProps {
  title: string
  value?: string | number
  footerText?: string
  indicator?: string
  indicatorTone?: "positive" | "warning" | "neutral"
  icon: React.ComponentType<{ className?: string }>
  iconTone?: "navy" | "orange" | "green" | "muted"
  currencies?: Array<{ currency: "CDF" | "USD"; formatted: string }>
  className?: string
}

const ICON_TONE_CLASSES: Record<NonNullable<KpiCardProps["iconTone"]>, string> = {
  navy: "bg-primary/10 text-primary",
  orange: "bg-brand-orange/15 text-brand-orange",
  green: "bg-brand-green/15 text-brand-green",
  muted: "bg-muted text-muted-foreground",
}

const INDICATOR_TONE_CLASSES: Record<
  NonNullable<KpiCardProps["indicatorTone"]>,
  string
> = {
  positive: "bg-brand-green/12 text-emerald-700 dark:text-brand-green",
  warning: "bg-brand-orange/15 text-amber-800 dark:text-brand-orange",
  neutral: "bg-muted text-muted-foreground",
}

export function KpiCard({
  title,
  value,
  footerText,
  indicator,
  indicatorTone = "neutral",
  icon: Icon,
  iconTone = "navy",
  currencies,
  className,
}: KpiCardProps) {
  return (
    <div
      className={cn(
        "flex h-full min-w-0 flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-5 transition-colors hover:border-border/80",
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              ICON_TONE_CLASSES[iconTone]
            )}
          >
            <Icon className="size-4" />
          </div>
          <p className="truncate text-[13px] font-medium text-muted-foreground">
            {title}
          </p>
        </div>
      </div>

      {currencies ? (
        <div className="flex flex-col gap-1">
          {currencies.map((item) => (
            <div
              key={item.currency}
              className="flex items-baseline justify-between gap-2"
            >
              <span className="font-heading text-lg font-bold tracking-tight text-foreground tabular-nums sm:text-xl">
                {item.formatted}
              </span>
              <span className="text-[11px] font-medium text-muted-foreground">
                {item.currency === "CDF" ? "Francs" : "Dollars"}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="font-heading text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-[28px] sm:leading-none">
            {typeof value === "number"
              ? new Intl.NumberFormat("fr-FR").format(value)
              : value}
          </span>
          {indicator && (
            <span
              className={cn(
                "inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium whitespace-nowrap tabular-nums",
                INDICATOR_TONE_CLASSES[indicatorTone]
              )}
            >
              {indicator}
            </span>
          )}
        </div>
      )}

      {footerText && (
        <p className="truncate text-xs text-muted-foreground">{footerText}</p>
      )}
    </div>
  )
}
