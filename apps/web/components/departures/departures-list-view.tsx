"use client"

import * as React from "react"
import Link from "next/link"
import {
  Bus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Plus,
  Search,
  X,
} from "lucide-react"
import { KpiCard } from "@/components/dashboard/kpi-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useAppState } from "@/components/providers/app-state-provider"
import { AGENCIES, type AgencyId } from "@/lib/mock/dashboard"
import {
  DEPARTURE_STATUS_LABELS,
  type DepartureStatus,
} from "@/lib/mock/departures"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 6

const STATUS_BADGE_CLASSES: Record<DepartureStatus, string> = {
  prevu: "bg-secondary text-brand-navy",
  en_chargement: "bg-brand-orange/15 text-amber-800",
  pret_au_depart: "bg-brand-green/15 text-emerald-700",
  parti: "bg-brand-navy/12 text-brand-navy",
  arrive: "bg-muted text-muted-foreground",
}

const BAR_CLASSES: Record<DepartureStatus, string> = {
  prevu: "bg-brand-navy/35",
  en_chargement: "bg-brand-orange",
  pret_au_depart: "bg-brand-green",
  parti: "bg-brand-navy",
  arrive: "bg-muted-foreground/45",
}

export function DeparturesListView() {
  const { departures, selectedAgency, setSelectedAgency } = useAppState()

  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<
    "all" | DepartureStatus
  >("all")
  const [page, setPage] = React.useState(1)

  const filteredDepartures = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return departures.filter((dep) => {
      if (selectedAgency !== "all" && dep.agencyId !== selectedAgency) {
        return false
      }
      if (statusFilter !== "all" && dep.status !== statusFilter) {
        return false
      }
      if (q) {
        const haystack =
          `${dep.reference} ${dep.origin} ${dep.destination} ${dep.vehicleCode} ${dep.plateNumber} ${dep.driverName}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [departures, selectedAgency, statusFilter, search])

  const summary = React.useMemo(() => {
    const total = filteredDepartures.length
    const ready = filteredDepartures.filter(
      (d) => d.status === "pret_au_depart"
    ).length
    const inProgress = filteredDepartures.filter(
      (d) => d.status === "en_chargement" || d.status === "parti"
    ).length
    return { total, ready, inProgress }
  }, [filteredDepartures])

  const totalPages = Math.max(
    1,
    Math.ceil(filteredDepartures.length / PAGE_SIZE)
  )
  const currentPage = Math.min(page, totalPages)
  const paginatedDepartures = filteredDepartures.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  const hasFilters = search.trim().length > 0 || statusFilter !== "all"

  const resetFilters = () => {
    setSearch("")
    setStatusFilter("all")
    setPage(1)
  }

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
            Départs
          </h1>
          <p className="text-xs text-muted-foreground">
            Planification, occupation opérationnelle et confirmation manuelle
            des départs réels.
          </p>
        </div>
        <Button
          asChild
          className="h-9 rounded-xl bg-brand-orange px-4 text-xs font-semibold text-white hover:bg-brand-orange/90"
        >
          <Link href="/departures/new">
            <Plus className="size-4" />
            Nouveau départ
          </Link>
        </Button>
      </div>

      <section
        aria-label="Synthèse des départs"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <KpiCard
          title="Départs programmés"
          value={summary.total}
          delta="Toutes les rotations filtrées"
          deltaTone="neutral"
          icon={Bus}
          iconTone="navy"
        />
        <KpiCard
          title="Prêts au départ"
          value={summary.ready}
          delta={
            summary.ready > 0
              ? "Confirmation humaine requise"
              : "Aucune attente"
          }
          deltaTone={summary.ready > 0 ? "warning" : "positive"}
          icon={CheckCircle2}
          iconTone="green"
        />
        <KpiCard
          title="Chargement / En route"
          value={summary.inProgress}
          delta="Opérations actives"
          deltaTone="neutral"
          icon={Clock}
          iconTone="orange"
        />
      </section>

      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Référence, trajet, bus, chauffeur..."
              className="h-9 rounded-lg border-border bg-background pl-8 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={selectedAgency}
              onValueChange={(value) => {
                setSelectedAgency(value as AgencyId)
                setPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-[170px] rounded-lg border-border bg-background text-xs">
                <SelectValue placeholder="Agence" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les agences</SelectItem>
                {AGENCIES.map((agency) => (
                  <SelectItem key={agency.id} value={agency.id}>
                    {agency.city}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(value) => {
                setStatusFilter(value as "all" | DepartureStatus)
                setPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-[165px] rounded-lg border-border bg-background text-xs">
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous statuts</SelectItem>
                <SelectItem value="prevu">Prévu</SelectItem>
                <SelectItem value="en_chargement">En chargement</SelectItem>
                <SelectItem value="pret_au_depart">Prêt au départ</SelectItem>
                <SelectItem value="parti">Parti</SelectItem>
                <SelectItem value="arrive">Arrivé</SelectItem>
              </SelectContent>
            </Select>

            {hasFilters && (
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-9 rounded-lg px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
                Réinitialiser
              </Button>
            )}
          </div>
        </div>

        <CardContent className="p-0">
          {paginatedDepartures.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-5 py-12 text-center">
              <Bus className="size-8 text-muted-foreground/45" />
              <p className="font-heading text-sm font-semibold text-brand-navy">
                Aucun départ trouvé
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Modifiez vos filtres ou programmez un nouveau départ pour cette
                agence.
              </p>
              <div className="mt-2 flex items-center gap-2">
                {hasFilters && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={resetFilters}
                    className="h-8 rounded-lg text-xs"
                  >
                    Effacer les filtres
                  </Button>
                )}
                <Button
                  size="sm"
                  asChild
                  className="h-8 rounded-lg bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
                >
                  <Link href="/departures/new">Nouveau départ</Link>
                </Button>
              </div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                  <TableHead className="h-10 pl-4 text-xs font-semibold text-muted-foreground">
                    Référence
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Trajet
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Heure
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground md:table-cell">
                    Véhicule
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground xl:table-cell">
                    Chauffeur
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Passagers / capacité
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground sm:table-cell">
                    Colis
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Statut
                  </TableHead>
                  <TableHead className="h-10 pr-4 text-right text-xs font-semibold text-muted-foreground">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedDepartures.map((dep) => {
                  const pct =
                    dep.capacity > 0
                      ? Math.min(
                          100,
                          Math.round((dep.passengersCount / dep.capacity) * 100)
                        )
                      : 0
                  return (
                    <TableRow
                      key={dep.id}
                      className="border-b border-border/70 transition-colors hover:bg-muted/35"
                    >
                      <TableCell className="py-3 pl-4 font-mono text-xs font-medium text-brand-navy tabular-nums">
                        <Link
                          href={`/departures/${dep.id}`}
                          className="hover:text-brand-orange hover:underline"
                        >
                          {dep.reference}
                        </Link>
                      </TableCell>
                      <TableCell className="py-3 text-xs font-medium text-foreground">
                        {dep.origin} → {dep.destination}
                      </TableCell>
                      <TableCell className="py-3 text-xs font-semibold text-brand-navy tabular-nums">
                        {dep.scheduledTime}
                      </TableCell>
                      <TableCell className="hidden py-3 text-xs md:table-cell">
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">
                            {dep.vehicleCode}
                          </span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {dep.plateNumber}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden py-3 text-xs text-muted-foreground xl:table-cell">
                        {dep.driverName}
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex min-w-[115px] flex-col gap-1">
                          <span className="text-xs font-medium text-foreground tabular-nums">
                            {dep.passengersCount} / {dep.capacity}
                          </span>
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                BAR_CLASSES[dep.status]
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="hidden py-3 text-xs text-muted-foreground tabular-nums sm:table-cell">
                        {dep.parcelsCount}
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge
                          variant="secondary"
                          className={cn(
                            "h-5 rounded-md px-2 text-[10px] font-semibold",
                            STATUS_BADGE_CLASSES[dep.status]
                          )}
                        >
                          {DEPARTURE_STATUS_LABELS[dep.status]}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                          className="h-8 rounded-lg px-2.5 text-xs font-medium text-brand-navy hover:bg-brand-navy/5"
                        >
                          <Link href={`/departures/${dep.id}`}>
                            <Eye className="size-3.5" />
                            <span className="hidden sm:inline">Détails</span>
                          </Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>

        {filteredDepartures.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row">
            <span className="tabular-nums">
              Affichage de {(currentPage - 1) * PAGE_SIZE + 1} à{" "}
              {Math.min(currentPage * PAGE_SIZE, filteredDepartures.length)} sur{" "}
              {filteredDepartures.length} départ
              {filteredDepartures.length > 1 ? "s" : ""}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                aria-label="Page précédente"
                className="size-8 rounded-lg"
              >
                <ChevronLeft className="size-4" />
              </Button>
              <span className="px-2 font-medium text-foreground tabular-nums">
                {currentPage} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                aria-label="Page suivante"
                className="size-8 rounded-lg"
              >
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
