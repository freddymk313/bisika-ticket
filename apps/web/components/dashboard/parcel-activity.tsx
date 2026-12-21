"use client"

import * as React from "react"
import { Package } from "lucide-react"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import {
  PARCEL_STATUS_LABELS,
  type Parcel,
  type ParcelStatus,
} from "@/lib/mock/parcels"
import { formatMoney } from "@/lib/mock/dashboard"
import { cn } from "@/lib/utils"

type ParcelFilter = "all" | ParcelStatus

const PARCEL_BADGE_CLASSES: Record<ParcelStatus, string> = {
  en_attente: "bg-secondary text-secondary-foreground",
  charge: "bg-primary/10 text-primary",
  en_transit: "bg-brand-orange/15 text-amber-800 dark:text-brand-orange",
  arrive: "bg-sky-500/12 text-sky-800 dark:text-sky-300",
  remis: "bg-brand-green/12 text-emerald-700 dark:text-brand-green",
}

interface ParcelActivityProps {
  parcels: Parcel[]
  onResetFilters?: () => void
  hasSearch?: boolean
}

export function ParcelActivity({
  parcels,
  onResetFilters,
  hasSearch = false,
}: ParcelActivityProps) {
  const [statusFilter, setStatusFilter] = React.useState<ParcelFilter>("all")
  const [selectedParcel, setSelectedParcel] = React.useState<Parcel | null>(
    null
  )

  const filteredParcels = React.useMemo(() => {
    if (statusFilter === "all") return parcels
    return parcels.filter((p) => p.status === statusFilter)
  }, [parcels, statusFilter])

  return (
    <>
      <Card
        id="section-parcels"
        className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-none ring-0"
      >
        <CardHeader className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-0.5">
            <CardTitle className="font-heading text-base font-semibold text-foreground">
              Dernières opérations colis
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Suivi indépendant des billets passagers avec historique traçable
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter(value as ParcelFilter)
              }
            >
              <SelectTrigger
                className="h-8 w-[160px] rounded-xl border border-border bg-background text-xs font-medium"
                aria-label="Filtrer les colis par statut"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="en_attente">En attente</SelectItem>
                <SelectItem value="charge">Chargé</SelectItem>
                <SelectItem value="en_transit">En transit</SelectItem>
                <SelectItem value="arrive">Arrivé</SelectItem>
                <SelectItem value="remis">Remis</SelectItem>
              </SelectContent>
            </Select>
            {(statusFilter !== "all" || hasSearch) && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setStatusFilter("all")
                  onResetFilters?.()
                }}
                className="h-8 rounded-xl px-3 text-xs font-medium"
              >
                Voir tout
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {filteredParcels.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-5 py-10 text-center">
              <Package className="size-8 text-muted-foreground/50" />
              <p className="text-sm font-medium text-foreground">
                Aucun colis trouvé
              </p>
              <p className="text-xs text-muted-foreground">
                Ajustez les filtres pour afficher les opérations enregistrées.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                  <TableHead className="h-10 pl-5 text-xs font-semibold text-muted-foreground">
                    Référence colis
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Destinataire
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Destination
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground sm:table-cell">
                    Date
                  </TableHead>
                  <TableHead className="h-10 pr-5 text-right text-xs font-semibold text-muted-foreground">
                    Statut
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredParcels.map((parcel) => (
                  <TableRow
                    key={parcel.id}
                    onClick={() => setSelectedParcel(parcel)}
                    className="cursor-pointer border-b border-border/70 transition-colors hover:bg-muted/50"
                  >
                    <TableCell className="py-3 pl-5 font-mono text-xs font-medium text-foreground tabular-nums">
                      {parcel.reference}
                    </TableCell>
                    <TableCell className="py-3 text-xs font-medium text-foreground">
                      {parcel.recipientName}
                    </TableCell>
                    <TableCell className="py-3 text-xs text-muted-foreground">
                      {parcel.destination}
                    </TableCell>
                    <TableCell className="hidden py-3 text-xs text-muted-foreground tabular-nums sm:table-cell">
                      {parcel.dateLabel}
                    </TableCell>
                    <TableCell className="py-3 pr-5 text-right">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "h-6 rounded-md px-2 text-[11px] font-medium",
                          PARCEL_BADGE_CLASSES[parcel.status]
                        )}
                      >
                        {PARCEL_STATUS_LABELS[parcel.status]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Sheet
        open={Boolean(selectedParcel)}
        onOpenChange={(open) => {
          if (!open) setSelectedParcel(null)
        }}
      >
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
          {selectedParcel && (
            <>
              <SheetHeader className="border-b border-border p-5">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="secondary"
                    className={cn(
                      "h-6 rounded-md px-2 text-[11px] font-medium",
                      PARCEL_BADGE_CLASSES[selectedParcel.status]
                    )}
                  >
                    {PARCEL_STATUS_LABELS[selectedParcel.status]}
                  </Badge>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {selectedParcel.reference}
                  </span>
                </div>
                <SheetTitle className="mt-1 font-heading text-lg font-semibold text-foreground">
                  Colis pour {selectedParcel.destination}
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  {selectedParcel.description}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-5 p-5 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Expéditeur
                    </p>
                    <p className="mt-1 font-semibold text-foreground">
                      {selectedParcel.senderName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                      {selectedParcel.senderPhone}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Destinataire
                    </p>
                    <p className="mt-1 font-semibold text-foreground">
                      {selectedParcel.recipientName}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                      {selectedParcel.recipientPhone}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5">
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Départ associé
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-medium text-foreground tabular-nums">
                      {selectedParcel.departureRef ?? "En attente d'affectation"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">Frais</p>
                    <p className="mt-0.5 font-heading text-sm font-bold text-foreground tabular-nums">
                      {formatMoney(
                        selectedParcel.feeAmount,
                        selectedParcel.feeCurrency
                      )}
                    </p>
                  </div>
                </div>

                <Separator />

                <div className="flex flex-col gap-3">
                  <p className="text-xs font-semibold text-foreground">
                    Historique traçable
                  </p>
                  <div className="flex flex-col gap-2.5">
                    {selectedParcel.history.map((entry, idx) => (
                      <div
                        key={`${entry.timestamp}-${idx}`}
                        className="rounded-xl border border-border bg-background p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge
                            variant="secondary"
                            className={cn(
                              "h-5 rounded-md px-2 text-[10px] font-medium",
                              PARCEL_BADGE_CLASSES[entry.status]
                            )}
                          >
                            {PARCEL_STATUS_LABELS[entry.status]}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {entry.timestamp}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs text-foreground">
                          {entry.note}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {entry.location} · Agent : {entry.agent}
                        </p>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Données de démonstration.
                  </p>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
