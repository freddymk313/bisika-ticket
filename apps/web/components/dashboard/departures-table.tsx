"use client"

import * as React from "react"
import {
  ArrowRight,
  Bus,
  CheckCircle2,
  Clock,
  Package,
  Users,
} from "lucide-react"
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Separator } from "@/components/ui/separator"
import {
  DEPARTURE_STATUS_LABELS,
  type Departure,
  type DepartureStatus,
} from "@/lib/mock/departures"
import { formatMoney } from "@/lib/mock/dashboard"
import { cn } from "@/lib/utils"

type DepartureFilter = "all" | DepartureStatus

const STATUS_BADGE_CLASSES: Record<DepartureStatus, string> = {
  prevu: "bg-secondary text-secondary-foreground",
  en_chargement: "bg-primary/10 text-primary",
  pret_au_depart: "bg-brand-orange/15 text-amber-800 dark:text-brand-orange",
  parti: "bg-brand-green/12 text-emerald-700 dark:text-brand-green",
  arrive: "bg-muted text-muted-foreground",
}

const BAR_CLASSES: Record<DepartureStatus, string> = {
  prevu: "bg-muted-foreground/50",
  en_chargement: "bg-primary",
  pret_au_depart: "bg-brand-orange",
  parti: "bg-brand-green",
  arrive: "bg-brand-green",
}

interface DeparturesTableProps {
  departures: Departure[]
  onConfirmDeparture: (departureId: string) => void
  onResetFilters?: () => void
  hasSearch?: boolean
}

export function DeparturesTable({
  departures,
  onConfirmDeparture,
  onResetFilters,
  hasSearch = false,
}: DeparturesTableProps) {
  const [statusFilter, setStatusFilter] =
    React.useState<DepartureFilter>("all")
  const [selectedDepartureId, setSelectedDepartureId] = React.useState<
    string | null
  >(null)

  const filteredDepartures = React.useMemo(() => {
    if (statusFilter === "all") return departures
    return departures.filter((d) => d.status === statusFilter)
  }, [departures, statusFilter])

  const selectedDeparture = React.useMemo(
    () => departures.find((d) => d.id === selectedDepartureId) ?? null,
    [departures, selectedDepartureId]
  )

  return (
    <>
      <Card
        id="section-departures"
        className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-none ring-0"
      >
        <CardHeader className="flex flex-col gap-3 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 flex-col gap-0.5">
            <CardTitle className="font-heading text-base font-semibold text-foreground">
              Prochains départs
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Enregistrement par ordre d&apos;arrivée · sans attribution de siège
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Tabs
              value={statusFilter}
              onValueChange={(value) =>
                setStatusFilter(value as DepartureFilter)
              }
            >
              <TabsList className="h-8 rounded-xl bg-muted p-0.5">
                <TabsTrigger
                  value="all"
                  className="h-7 rounded-lg px-2.5 text-xs whitespace-nowrap"
                >
                  Tous
                </TabsTrigger>
                <TabsTrigger
                  value="pret_au_depart"
                  className="h-7 rounded-lg px-2.5 text-xs whitespace-nowrap"
                >
                  Prêts
                </TabsTrigger>
                <TabsTrigger
                  value="en_chargement"
                  className="h-7 rounded-lg px-2.5 text-xs whitespace-nowrap"
                >
                  Chargement
                </TabsTrigger>
                <TabsTrigger
                  value="prevu"
                  className="h-7 rounded-lg px-2.5 text-xs whitespace-nowrap"
                >
                  Prévus
                </TabsTrigger>
              </TabsList>
            </Tabs>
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
          {filteredDepartures.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-5 py-10 text-center">
              <Bus className="size-8 text-muted-foreground/50" />
              <p className="text-sm font-medium text-foreground">
                Aucun départ trouvé
              </p>
              <p className="text-xs text-muted-foreground">
                Modifiez le filtre ou sélectionnez une autre agence.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusFilter("all")
                  onResetFilters?.()
                }}
                className="mt-1 rounded-xl text-xs"
              >
                Afficher tous les départs
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                  <TableHead className="h-10 pl-5 text-xs font-semibold text-muted-foreground">
                    Référence
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Destination
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground md:table-cell">
                    Véhicule
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Heure prévue
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Passagers / Capacité
                  </TableHead>
                  <TableHead className="h-10 pr-5 text-right text-xs font-semibold text-muted-foreground">
                    Statut
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDepartures.map((departure) => {
                  const fillPercent = Math.min(
                    100,
                    Math.round(
                      (departure.passengersCount / departure.capacity) * 100
                    )
                  )
                  return (
                    <TableRow
                      key={departure.id}
                      onClick={() => setSelectedDepartureId(departure.id)}
                      className="cursor-pointer border-b border-border/70 transition-colors hover:bg-muted/50"
                    >
                      <TableCell className="py-3 pl-5 font-mono text-xs font-medium text-foreground tabular-nums">
                        {departure.reference}
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                          <span>{departure.origin}</span>
                          <ArrowRight className="size-3 shrink-0 text-muted-foreground" />
                          <span>{departure.destination}</span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden py-3 md:table-cell">
                        <div className="flex flex-col">
                          <span className="text-xs font-medium text-foreground">
                            {departure.vehicleCode}
                          </span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {departure.plateNumber}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 text-xs font-medium text-foreground tabular-nums">
                        {departure.scheduledTime}
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex min-w-[130px] flex-col gap-1.5">
                          <span className="text-xs font-medium text-foreground tabular-nums">
                            {departure.passengersCount} / {departure.capacity}{" "}
                            <span className="font-normal text-muted-foreground">
                              passagers
                            </span>
                          </span>
                          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                BAR_CLASSES[departure.status]
                              )}
                              style={{ width: `${fillPercent}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3 pr-5 text-right">
                        <Badge
                          variant="secondary"
                          className={cn(
                            "h-6 rounded-md px-2 text-[11px] font-medium",
                            STATUS_BADGE_CLASSES[departure.status]
                          )}
                        >
                          {DEPARTURE_STATUS_LABELS[departure.status]}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Sheet
        open={Boolean(selectedDeparture)}
        onOpenChange={(open) => {
          if (!open) setSelectedDepartureId(null)
        }}
      >
        <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
          {selectedDeparture && (
            <>
              <SheetHeader className="border-b border-border p-5">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="secondary"
                    className={cn(
                      "h-6 rounded-md px-2 text-[11px] font-medium",
                      STATUS_BADGE_CLASSES[selectedDeparture.status]
                    )}
                  >
                    {DEPARTURE_STATUS_LABELS[selectedDeparture.status]}
                  </Badge>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {selectedDeparture.reference}
                  </span>
                </div>
                <SheetTitle className="mt-1 font-heading text-lg font-semibold text-foreground">
                  {selectedDeparture.origin} → {selectedDeparture.destination}
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Détails opérationnels du départ et derniers passagers
                  enregistrés (ordre chronologique, sans siège numéroté).
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-5 p-5">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Clock className="size-3.5" />
                      <span>Heure prévue</span>
                    </div>
                    <p className="mt-1 font-heading text-base font-semibold text-foreground tabular-nums">
                      {selectedDeparture.scheduledTime}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Users className="size-3.5" />
                      <span>Occupation</span>
                    </div>
                    <p className="mt-1 font-heading text-base font-semibold text-foreground tabular-nums">
                      {selectedDeparture.passengersCount} /{" "}
                      {selectedDeparture.capacity}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Bus className="size-3.5" />
                      <span>Véhicule</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-foreground">
                      {selectedDeparture.vehicleCode} ·{" "}
                      {selectedDeparture.plateNumber}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {selectedDeparture.driverName}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Package className="size-3.5" />
                      <span>Colis affectés</span>
                    </div>
                    <p className="mt-1 font-heading text-base font-semibold text-foreground tabular-nums">
                      {selectedDeparture.parcelsCount} colis
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-background p-3.5 text-xs">
                  <p className="font-medium text-foreground">
                    Tarifs de référence (par passager)
                  </p>
                  <div className="mt-1.5 flex items-center gap-4 text-muted-foreground tabular-nums">
                    <span>
                      {formatMoney(selectedDeparture.fareCdf, "CDF")}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatMoney(selectedDeparture.fareUsd, "USD")}
                    </span>
                  </div>
                </div>

                {selectedDeparture.status === "pret_au_depart" && (
                  <div className="rounded-xl border border-brand-orange/40 bg-accent p-4">
                    <p className="text-xs font-semibold text-foreground">
                      Confirmation humaine obligatoire
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {selectedDeparture.readyReason === "capacity_reached"
                        ? "Le bus a atteint sa capacité maximale."
                        : "L'heure prévue de départ est atteinte."}{" "}
                      Le passage au statut « Parti » nécessite la validation
                      d&apos;un responsable autorisé.
                    </p>
                    <Button
                      size="sm"
                      onClick={() => onConfirmDeparture(selectedDeparture.id)}
                      className="mt-3 h-8 w-full rounded-xl bg-brand-orange text-xs font-semibold text-primary-foreground hover:bg-brand-orange/90"
                    >
                      <CheckCircle2 className="size-3.5" />
                      Confirmer le départ réel (démo)
                    </Button>
                  </div>
                )}

                <Separator />

                <div className="flex flex-col gap-2.5">
                  <p className="text-xs font-semibold text-foreground">
                    Derniers passagers enregistrés
                  </p>
                  <div className="divide-y divide-border rounded-xl border border-border">
                    {selectedDeparture.recentPassengers.map((passenger) => (
                      <div
                        key={passenger.ticketRef}
                        className="flex items-center justify-between gap-3 p-3 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">
                            N° {passenger.orderNumber} ·{" "}
                            {passenger.passengerName}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
                            {passenger.ticketRef}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {passenger.paymentMethod}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    L&apos;embarquement suit strictement l&apos;ordre
                    d&apos;enregistrement (V1.0). Données de démonstration.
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
