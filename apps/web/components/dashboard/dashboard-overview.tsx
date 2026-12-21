"use client"

import * as React from "react"
import {
  Bus,
  CheckCircle2,
  Info,
  MapPin,
  Package,
  Ticket,
  Wallet,
  X,
} from "lucide-react"
import { KpiCard } from "./kpi-card"
import { OperationalAlertCard } from "./operational-alert"
import { DeparturesTable } from "./departures-table"
import { ParcelActivity } from "./parcel-activity"
import { FinancialOverview } from "./financial-overview"
import { TerminalStatus } from "./terminal-status"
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
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  AGENCIES,
  KPI_BY_AGENCY,
  formatMoney,
  type AgencyId,
  type OperationalAlert,
} from "@/lib/mock/dashboard"
import { DEPARTURES, type Departure } from "@/lib/mock/departures"
import { PARCELS } from "@/lib/mock/parcels"
import { FINANCE_BY_AGENCY } from "@/lib/mock/finance"
import { TERMINALS } from "@/lib/mock/terminals"

interface DashboardOverviewProps {
  selectedAgency: AgencyId
  onSelectAgency: (agency: AgencyId) => void
  searchQuery: string
  onClearSearch: () => void
  alerts: OperationalAlert[]
  focusedAlert: OperationalAlert | null
  onFocusedAlertChange: (alert: OperationalAlert | null) => void
  moduleNotice: string | null
  onDismissModuleNotice: () => void
  lastSyncTime: string
}

export function DashboardOverview({
  selectedAgency,
  onSelectAgency,
  searchQuery,
  onClearSearch,
  alerts,
  focusedAlert,
  onFocusedAlertChange,
  moduleNotice,
  onDismissModuleNotice,
  lastSyncTime,
}: DashboardOverviewProps) {
  const [departuresState, setDeparturesState] =
    React.useState<Departure[]>(DEPARTURES)
  const [actionFeedback, setActionFeedback] = React.useState<string | null>(
    null
  )

  const kpi = KPI_BY_AGENCY[selectedAgency]
  const finance = FINANCE_BY_AGENCY[selectedAgency]

  const filteredDepartures = React.useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return departuresState.filter((dep) => {
      const agencyMatch =
        selectedAgency === "all" || dep.agencyId === selectedAgency
      if (!agencyMatch) return false
      if (!normalized) return true
      return (
        dep.reference.toLowerCase().includes(normalized) ||
        dep.destination.toLowerCase().includes(normalized) ||
        dep.origin.toLowerCase().includes(normalized) ||
        dep.vehicleCode.toLowerCase().includes(normalized) ||
        dep.plateNumber.toLowerCase().includes(normalized)
      )
    })
  }, [departuresState, selectedAgency, searchQuery])

  const filteredParcels = React.useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase()
    return PARCELS.filter((parcel) => {
      const agencyMatch =
        selectedAgency === "all" || parcel.agencyId === selectedAgency
      if (!agencyMatch) return false
      if (!normalized) return true
      return (
        parcel.reference.toLowerCase().includes(normalized) ||
        parcel.recipientName.toLowerCase().includes(normalized) ||
        parcel.destination.toLowerCase().includes(normalized)
      )
    })
  }, [selectedAgency, searchQuery])

  const filteredTerminals = React.useMemo(() => {
    if (selectedAgency === "all") return TERMINALS
    return TERMINALS.filter((t) => t.agencyId === selectedAgency)
  }, [selectedAgency])

  const handleConfirmDeparture = React.useCallback((departureId: string) => {
    setDeparturesState((prev) =>
      prev.map((dep) =>
        dep.id === departureId ? { ...dep, status: "parti" } : dep
      )
    )
    const found = departuresState.find((d) => d.id === departureId)
    if (found) {
      setActionFeedback(
        `Départ ${found.reference} (${found.origin} → ${found.destination}) confirmé au statut « Parti » en mode démonstration.`
      )
    }
  }, [departuresState])

  const displayedAlerts = alerts.slice(0, 2)
  const readyCount = filteredDepartures.filter(
    (d) => d.status === "pret_au_depart"
  ).length

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="font-heading text-2xl font-bold tracking-tight text-foreground">
            Tableau de bord
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Suivez les activités de votre compagnie.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <div className="w-full sm:w-auto md:hidden">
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

          <p className="text-xs text-muted-foreground tabular-nums">
            Données de démonstration · Dernière synchro à {lastSyncTime}
          </p>
        </div>
      </div>

      {moduleNotice && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-4 py-3 text-xs text-foreground">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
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
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-brand-green/30 bg-brand-green/10 px-4 py-3 text-xs text-foreground">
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
        aria-label="Indicateurs clés du jour"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <KpiCard
          title="Billets vendus aujourd'hui"
          value={kpi.ticketsSold}
          indicator={kpi.ticketsDelta}
          indicatorTone={
            kpi.ticketsDelta.includes("attente") ? "warning" : "positive"
          }
          icon={Ticket}
          iconTone="navy"
          footerText="1 billet individuel par passager"
        />
        <KpiCard
          title="Colis enregistrés aujourd'hui"
          value={kpi.parcelsRegistered}
          indicator={kpi.parcelsDelta}
          indicatorTone="positive"
          icon={Package}
          iconTone="orange"
          footerText="Suivi indépendant des billets"
        />
        <KpiCard
          title="Départs du jour"
          value={kpi.departuresTotal}
          indicator={`${readyCount} prêt${readyCount > 1 ? "s" : ""}`}
          indicatorTone={readyCount > 0 ? "warning" : "neutral"}
          icon={Bus}
          iconTone="navy"
          footerText={`${kpi.departuresActive} départs en cours`}
        />
        <KpiCard
          title="Recettes du jour"
          currencies={[
            {
              currency: "CDF",
              formatted: formatMoney(kpi.revenueCdf, "CDF"),
            },
            {
              currency: "USD",
              formatted: formatMoney(kpi.revenueUsd, "USD"),
            },
          ]}
          icon={Wallet}
          iconTone="green"
          footerText={kpi.revenueNote}
        />
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">
          {displayedAlerts.length > 0 && (
            <section
              aria-label="Alertes opérationnelles"
              className="grid grid-cols-1 gap-4 md:grid-cols-2"
            >
              {displayedAlerts.map((alert) => (
                <OperationalAlertCard
                  key={alert.id}
                  alert={alert}
                  onSelect={(selected) => onFocusedAlertChange(selected)}
                />
              ))}
            </section>
          )}

          <DeparturesTable
            departures={filteredDepartures}
            onConfirmDeparture={handleConfirmDeparture}
            onResetFilters={onClearSearch}
            hasSearch={Boolean(searchQuery.trim())}
          />

          <ParcelActivity
            parcels={filteredParcels}
            onResetFilters={onClearSearch}
            hasSearch={Boolean(searchQuery.trim())}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-5 lg:col-span-4">
          <FinancialOverview finance={finance} />
          <TerminalStatus terminals={filteredTerminals} />
        </div>
      </div>

      <footer className="flex flex-col items-start justify-between gap-2 border-t border-border pt-4 text-xs text-muted-foreground sm:flex-row sm:items-center">
        <p>
          Bisika Ticket V1.0 — Données de démonstration synchronisées (aucun
          suivi GPS ni attribution de siège).
        </p>
        <p className="tabular-nums">
          Dernière synchronisation reçue : {lastSyncTime}
        </p>
      </footer>

      <Sheet
        open={Boolean(focusedAlert)}
        onOpenChange={(open) => {
          if (!open) onFocusedAlertChange(null)
        }}
      >
        <SheetContent className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          {focusedAlert && (
            <>
              <SheetHeader className="border-b border-border p-5">
                <div className="flex items-center gap-2">
                  <Badge
                    variant="secondary"
                    className={
                      focusedAlert.type === "departure_ready"
                        ? "h-6 rounded-md bg-brand-orange/15 px-2 text-[11px] font-medium text-amber-800 dark:text-brand-orange"
                        : "h-6 rounded-md bg-destructive/10 px-2 text-[11px] font-medium text-destructive"
                    }
                  >
                    {focusedAlert.type === "departure_ready"
                      ? "Départ à confirmer"
                      : "Caisse à vérifier"}
                  </Badge>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {focusedAlert.timestamp}
                  </span>
                </div>
                <SheetTitle className="mt-1 font-heading text-lg font-semibold text-foreground">
                  {focusedAlert.title}
                </SheetTitle>
                <SheetDescription className="text-xs text-muted-foreground">
                  {focusedAlert.subtitle}
                </SheetDescription>
              </SheetHeader>

              <div className="flex flex-col gap-4 p-5 text-xs">
                <div className="rounded-xl border border-border bg-muted/30 p-3.5">
                  <p className="text-[11px] text-muted-foreground">Référence</p>
                  <p className="mt-0.5 font-mono text-xs font-medium text-foreground tabular-nums">
                    {focusedAlert.reference}
                  </p>
                </div>

                <p className="leading-relaxed text-foreground">
                  {focusedAlert.detail}
                </p>

                <p className="text-[11px] text-muted-foreground">
                  Alerte illustrative (données de démonstration).
                </p>

                <Button
                  size="sm"
                  onClick={() => {
                    onFocusedAlertChange(null)
                    const sectionId =
                      focusedAlert.type === "departure_ready"
                        ? "section-departures"
                        : "section-finance"
                    document
                      .getElementById(sectionId)
                      ?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }}
                  className="h-9 rounded-xl bg-primary text-xs font-semibold text-primary-foreground hover:bg-primary/90"
                >
                  {focusedAlert.actionLabel}
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}
