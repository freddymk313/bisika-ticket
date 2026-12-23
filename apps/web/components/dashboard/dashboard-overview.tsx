"use client"

import * as React from "react"
import {
  Bus,
  CheckCircle2,
  Info,
  MapPin,
  Package,
  Ticket,
  Users,
  X,
} from "lucide-react"
import { KpiCard } from "./kpi-card"
import { FinancialOverview } from "./financial-overview"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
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
  AGENCIES,
  KPI_BY_AGENCY,
  formatMoney,
  type AgencyId,
} from "@/lib/mock/dashboard"
import {
  DEPARTURES,
  DEPARTURE_STATUS_LABELS,
  type Departure,
  type DepartureStatus,
} from "@/lib/mock/departures"
import { FINANCE_BY_AGENCY } from "@/lib/mock/finance"
import { cn } from "@/lib/utils"

interface DashboardOverviewProps {
  selectedAgency: AgencyId
  onSelectAgency: (agency: AgencyId) => void
  moduleNotice: string | null
  onDismissModuleNotice: () => void
  lastSyncTime: string
}

const STATUS_BADGE_CLASSES: Record<DepartureStatus, string> = {
  prevu: "bg-secondary text-brand-navy",
  en_chargement: "bg-brand-orange/15 text-amber-800",
  pret_au_depart: "bg-brand-green/15 text-emerald-700",
  parti: "bg-brand-green/15 text-emerald-700",
  arrive: "bg-muted text-muted-foreground",
}

const SHORT_STATUS_LABELS: Record<DepartureStatus, string> = {
  prevu: "Prévu",
  en_chargement: "En chargement",
  pret_au_depart: "Prêt au départ",
  parti: "Parti",
  arrive: "Arrivé",
}

export function DashboardOverview({
  selectedAgency,
  onSelectAgency,
  moduleNotice,
  onDismissModuleNotice,
  lastSyncTime,
}: DashboardOverviewProps) {
  const [departuresState, setDeparturesState] =
    React.useState<Departure[]>(DEPARTURES)
  const [selectedDepartureId, setSelectedDepartureId] = React.useState<
    string | null
  >(null)
  const [actionFeedback, setActionFeedback] = React.useState<string | null>(
    null
  )

  const kpi = KPI_BY_AGENCY[selectedAgency]
  const finance = FINANCE_BY_AGENCY[selectedAgency]

  const upcomingDepartures = React.useMemo(() => {
    const list =
      selectedAgency === "all"
        ? departuresState
        : departuresState.filter((d) => d.agencyId === selectedAgency)
    return list.slice(0, 3)
  }, [departuresState, selectedAgency])

  const selectedDeparture = React.useMemo(
    () => departuresState.find((d) => d.id === selectedDepartureId) ?? null,
    [departuresState, selectedDepartureId]
  )

  const handleConfirmDeparture = React.useCallback(
    (departureId: string) => {
      setDeparturesState((prev) =>
        prev.map((dep) =>
          dep.id === departureId ? { ...dep, status: "parti" } : dep
        )
      )
      const found = departuresState.find((d) => d.id === departureId)
      if (found) {
        setActionFeedback(
          `Départ ${found.origin} → ${found.destination} (${found.scheduledTime}) confirmé au statut « Parti » (démo).`
        )
      }
    },
    [departuresState]
  )

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:hidden">
        <Select
          value={selectedAgency}
          onValueChange={(value) => onSelectAgency(value as AgencyId)}
        >
          <SelectTrigger
            className="h-9 w-full rounded-xl border border-border bg-card text-xs font-medium"
            aria-label="Sélectionner l'agence"
          >
            <span className="flex items-center gap-1.5">
              <MapPin className="size-3.5 text-brand-orange" />
              <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les agences</SelectItem>
            {AGENCIES.map((agency) => (
              <SelectItem key={agency.id} value={agency.id}>
                {agency.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {moduleNotice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-brand-navy/15 bg-card px-4 py-3 text-xs text-foreground">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0 text-brand-navy" />
            <p className="leading-relaxed">{moduleNotice}</p>
          </div>
          <button
            type="button"
            onClick={onDismissModuleNotice}
            className="shrink-0 cursor-pointer rounded-md p-0.5 text-muted-foreground hover:text-foreground"
            aria-label="Fermer le message"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {actionFeedback && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-brand-green/30 bg-brand-green/10 px-4 py-3 text-xs text-foreground">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-brand-green" />
            <p>{actionFeedback}</p>
          </div>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="shrink-0 cursor-pointer rounded-md p-0.5 text-muted-foreground hover:text-foreground"
            aria-label="Fermer la confirmation"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <section
        aria-label="Indicateurs principaux"
        className="flex snap-x snap-mandatory items-stretch gap-4 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-3 md:overflow-visible"
      >
        <KpiCard
          title="Ventes aujourd'hui"
          value={formatMoney(kpi.revenueCdf, "CDF")}
          secondaryValue={formatMoney(kpi.revenueUsd, "USD")}
          delta={kpi.ticketsDelta}
          deltaTone={
            kpi.ticketsDelta.includes("attente") ? "warning" : "positive"
          }
          icon={Ticket}
          iconTone="navy"
          className="h-auto w-full shrink-0 snap-start md:h-full md:w-auto"
        />
        <KpiCard
          title="Colis traités"
          value={kpi.parcelsRegistered}
          delta={kpi.parcelsDelta}
          deltaTone="positive"
          icon={Package}
          iconTone="orange"
          className="h-auto w-full shrink-0 snap-start md:h-full md:w-auto"
        />
        <KpiCard
          title="Bus prêts"
          value={`${kpi.busesReady} / ${kpi.busesTotal}`}
          delta={
            kpi.departuresReady > 0
              ? `${kpi.departuresReady} en attente de confirmation`
              : "Tous les départs confirmés"
          }
          deltaTone="neutral"
          icon={Bus}
          iconTone="green"
          className="h-auto w-full shrink-0 snap-start md:h-full md:w-auto"
        />
      </section>

      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <FinancialOverview finance={finance} />
        </div>

        <div className="min-w-0 lg:col-span-1">
          <Card
            id="section-departures"
            className="h-full gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 md:py-4 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0"
          >
            <CardHeader className="px-5 pt-5 pb-3">
              <CardTitle className="font-heading text-base font-bold text-brand-navy">
                Prochains départs
              </CardTitle>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col divide-y divide-border px-5 pt-0 pb-3">
              {upcomingDepartures.map((departure) => (
                <button
                  key={departure.id}
                  type="button"
                  onClick={() => setSelectedDepartureId(departure.id)}
                  className="flex w-full cursor-pointer items-start gap-3 py-4 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-navy/8 text-brand-navy">
                    <Bus className="size-4" />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate font-heading text-sm font-semibold text-brand-navy">
                        {departure.origin} → {departure.destination}
                      </p>
                      <span className="shrink-0 text-xs font-semibold text-brand-navy tabular-nums">
                        {departure.scheduledTime}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {departure.passengersCount} / {departure.capacity}{" "}
                        passagers
                      </span>
                      <Badge
                        variant="secondary"
                        className={cn(
                          "h-5 rounded-md px-2 text-[10px] font-semibold",
                          STATUS_BADGE_CLASSES[departure.status]
                        )}
                      >
                        {SHORT_STATUS_LABELS[departure.status]}
                      </Badge>
                    </div>
                  </div>
                </button>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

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
                      "h-6 rounded-md px-2 text-[11px] font-semibold",
                      STATUS_BADGE_CLASSES[selectedDeparture.status]
                    )}
                  >
                    {DEPARTURE_STATUS_LABELS[selectedDeparture.status]}
                  </Badge>
                  <span className="font-mono text-xs text-muted-foreground tabular-nums">
                    {selectedDeparture.reference}
                  </span>
                </div>
                <SheetTitle className="mt-1 font-heading text-lg font-bold text-brand-navy">
                  {selectedDeparture.origin} → {selectedDeparture.destination}
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  Embarquement selon l&apos;ordre d&apos;enregistrement (sans
                  attribution de siège).
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-1 flex-col gap-4 p-5 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-[11px] text-muted-foreground">
                      Heure prévue
                    </p>
                    <p className="mt-1 font-heading text-base font-bold text-brand-navy tabular-nums">
                      {selectedDeparture.scheduledTime}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Users className="size-3.5" />
                      Passagers
                    </p>
                    <p className="mt-1 font-heading text-base font-bold text-brand-navy tabular-nums">
                      {selectedDeparture.passengersCount} /{" "}
                      {selectedDeparture.capacity}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-background p-3.5">
                  <p className="text-[11px] text-muted-foreground">Véhicule</p>
                  <p className="mt-0.5 font-semibold text-foreground">
                    {selectedDeparture.vehicleCode} ·{" "}
                    {selectedDeparture.plateNumber}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Chauffeur : {selectedDeparture.driverName}
                  </p>
                </div>

                {selectedDeparture.status === "pret_au_depart" && (
                  <div className="rounded-xl border border-brand-orange/40 bg-accent p-4">
                    <p className="text-xs font-semibold text-brand-navy">
                      Confirmation humaine obligatoire
                    </p>
                    <p className="mt-1 leading-relaxed text-muted-foreground">
                      {selectedDeparture.readyReason === "capacity_reached"
                        ? "Le bus est plein."
                        : "L'heure prévue est atteinte."}{" "}
                      Un responsable autorisé doit confirmer le départ réel.
                    </p>
                    <Button
                      size="sm"
                      onClick={() =>
                        handleConfirmDeparture(selectedDeparture.id)
                      }
                      className="mt-3 h-9 w-full rounded-xl bg-brand-orange text-xs font-semibold text-brand-navy hover:bg-brand-orange/90"
                    >
                      <CheckCircle2 className="size-4" />
                      Confirmer le départ réel (démo)
                    </Button>
                  </div>
                )}

                <Separator />

                <div className="flex flex-col gap-2">
                  <p className="text-xs font-semibold text-brand-navy">
                    Derniers passagers enregistrés
                  </p>
                  <div className="divide-y divide-border rounded-xl border border-border">
                    {selectedDeparture.recentPassengers.map((passenger) => (
                      <div
                        key={passenger.ticketRef}
                        className="flex items-center justify-between gap-2 p-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">
                            N° {passenger.orderNumber} ·{" "}
                            {passenger.passengerName}
                          </p>
                          <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                            {passenger.ticketRef}
                          </p>
                        </div>
                        <span className="shrink-0 text-[11px] text-muted-foreground">
                          {passenger.paymentMethod}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
