import * as React from "react"
import { CloudCheck, CloudOff, Printer, Smartphone } from "lucide-react"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import type { TerminalStatusItem } from "@/lib/mock/terminals"
import { cn } from "@/lib/utils"

interface TerminalStatusProps {
  terminals: TerminalStatusItem[]
}

export function TerminalStatus({ terminals }: TerminalStatusProps) {
  const onlineCount = terminals.filter(
    (t) => t.connectionState === "online"
  ).length
  const offlineCount = terminals.length - onlineCount
  const pendingTotal = terminals.reduce(
    (sum, t) => sum + t.pendingOperations,
    0
  )

  return (
    <Card
      id="section-terminals"
      className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-none ring-0"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
        <div className="flex min-w-0 items-center gap-2">
          <Smartphone className="size-4 shrink-0 text-primary" />
          <CardTitle className="truncate font-heading text-base font-semibold text-foreground">
            État des terminaux
          </CardTitle>
        </div>
        <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
          {onlineCount} en ligne · {offlineCount} hors ligne
        </span>
      </CardHeader>

      <CardContent className="flex flex-col gap-3 p-5">
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-border bg-muted/35 p-3">
            <p className="text-[11px] text-muted-foreground">
              Terminaux actifs
            </p>
            <p className="mt-0.5 font-heading text-lg font-bold text-foreground tabular-nums">
              {onlineCount} / {terminals.length}
            </p>
          </div>
          <div className="rounded-xl border border-border bg-muted/35 p-3">
            <p className="text-[11px] text-muted-foreground">
              En attente de synchro
            </p>
            <p className="mt-0.5 font-heading text-lg font-bold text-foreground tabular-nums">
              {pendingTotal}
            </p>
          </div>
        </div>

        <div className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {terminals.map((terminal) => {
            const isOnline = terminal.connectionState === "online"
            return (
              <div
                key={terminal.id}
                className="flex flex-col gap-1.5 p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {isOnline ? (
                      <CloudCheck className="size-4 shrink-0 text-brand-green" />
                    ) : (
                      <CloudOff className="size-4 shrink-0 text-brand-orange" />
                    )}
                    <span className="truncate font-semibold text-foreground">
                      {terminal.name}
                    </span>
                  </div>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "h-5 shrink-0 rounded-md px-2 text-[10px] font-medium",
                      isOnline
                        ? "bg-brand-green/12 text-emerald-700 dark:text-brand-green"
                        : "bg-brand-orange/15 text-amber-800 dark:text-brand-orange"
                    )}
                  >
                    {isOnline ? "En ligne" : "Hors ligne"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 pl-6 text-[11px] text-muted-foreground">
                  <span className="truncate">{terminal.agencyName}</span>
                  <span className="shrink-0 tabular-nums">
                    Synchro : {terminal.lastSyncAt}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pl-6 text-[11px]">
                  <span
                    className={cn(
                      "tabular-nums",
                      terminal.pendingOperations > 0
                        ? "font-medium text-amber-800 dark:text-brand-orange"
                        : "text-muted-foreground"
                    )}
                  >
                    {terminal.pendingOperations}{" "}
                    {terminal.pendingOperations > 1
                      ? "opérations en attente"
                      : "opération en attente"}
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-muted-foreground">
                    <Printer className="size-3" />
                    {terminal.printerStatus}
                  </span>
                </div>
              </div>
            )
          })}
        </div>

        <p className="text-[11px] leading-snug text-muted-foreground">
          Données de démonstration. Le suivi GPS n&apos;est pas inclus dans
          Bisika Ticket V1.0.
        </p>
      </CardContent>
    </Card>
  )
}
