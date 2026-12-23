"use client"

import * as React from "react"
import Link from "next/link"
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Package,
  Plus,
  Search,
  Truck,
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
import { AGENCIES, formatMoney, type AgencyId } from "@/lib/mock/dashboard"
import { PARCEL_STATUS_LABELS, type ParcelStatus } from "@/lib/mock/parcels"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 6

const STATUS_BADGE_CLASSES: Record<ParcelStatus, string> = {
  en_attente: "bg-secondary text-brand-navy",
  charge: "bg-brand-orange/15 text-amber-800",
  en_transit: "bg-brand-navy/12 text-brand-navy",
  arrive: "bg-brand-green/15 text-emerald-700",
  remis: "bg-muted text-muted-foreground",
}

export function ParcelsListView() {
  const { parcels, selectedAgency, setSelectedAgency } = useAppState()

  const [search, setSearch] = React.useState("")
  const [statusFilter, setStatusFilter] = React.useState<"all" | ParcelStatus>(
    "all"
  )
  const [destinationFilter, setDestinationFilter] =
    React.useState<string>("all")
  const [page, setPage] = React.useState(1)

  const destinations = React.useMemo(() => {
    return Array.from(new Set(parcels.map((p) => p.destination))).sort()
  }, [parcels])

  const filteredParcels = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return parcels.filter((parcel) => {
      if (selectedAgency !== "all" && parcel.agencyId !== selectedAgency) {
        return false
      }
      if (statusFilter !== "all" && parcel.status !== statusFilter) {
        return false
      }
      if (
        destinationFilter !== "all" &&
        parcel.destination !== destinationFilter
      ) {
        return false
      }
      if (q) {
        const haystack =
          `${parcel.reference} ${parcel.senderName} ${parcel.senderPhone} ${parcel.recipientName} ${parcel.recipientPhone} ${parcel.destination} ${parcel.description}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [parcels, selectedAgency, statusFilter, destinationFilter, search])

  const summary = React.useMemo(() => {
    const total = filteredParcels.length
    const pending = filteredParcels.filter(
      (p) => p.status === "en_attente"
    ).length
    const active = filteredParcels.filter(
      (p) => p.status === "charge" || p.status === "en_transit"
    ).length
    const delivered = filteredParcels.filter(
      (p) => p.status === "arrive" || p.status === "remis"
    ).length
    return { total, pending, active, delivered }
  }, [filteredParcels])

  const totalPages = Math.max(1, Math.ceil(filteredParcels.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedParcels = filteredParcels.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  const hasFilters =
    search.trim().length > 0 ||
    statusFilter !== "all" ||
    destinationFilter !== "all"

  const resetFilters = () => {
    setSearch("")
    setStatusFilter("all")
    setDestinationFilter("all")
    setPage(1)
  }

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
            Colis et expéditions
          </h1>
          <p className="text-xs text-muted-foreground">
            Suivi par étapes horodatées (dépôt, chargement, transit, arrivée et
            remise au destinataire).
          </p>
        </div>
        <Button
          asChild
          className="h-9 rounded-xl bg-brand-orange px-4 text-xs font-semibold text-white hover:bg-brand-orange/90"
        >
          <Link href="/parcels/new">
            <Plus className="size-4" />
            Nouvelle expédition
          </Link>
        </Button>
      </div>

      <section
        aria-label="Synthèse des colis"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <KpiCard
          title="Total des colis"
          value={summary.total}
          delta={`${summary.delivered} arrivé${summary.delivered > 1 ? "s" : ""} ou remis`}
          deltaTone="positive"
          icon={Package}
          iconTone="navy"
        />
        <KpiCard
          title="En attente"
          value={summary.pending}
          delta="À affecter ou charger"
          deltaTone="warning"
          icon={Clock}
          iconTone="orange"
        />
        <KpiCard
          title="Chargés / En transit"
          value={summary.active}
          delta="Suivi par étapes"
          deltaTone="neutral"
          icon={Truck}
          iconTone="green"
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
              placeholder="Référence, expéditeur, destinataire..."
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
              <SelectTrigger className="h-9 w-[165px] rounded-lg border-border bg-background text-xs">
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
                setStatusFilter(value as "all" | ParcelStatus)
                setPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-[150px] rounded-lg border-border bg-background text-xs">
                <SelectValue placeholder="Statut" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous statuts</SelectItem>
                <SelectItem value="en_attente">En attente</SelectItem>
                <SelectItem value="charge">Chargé</SelectItem>
                <SelectItem value="en_transit">En transit</SelectItem>
                <SelectItem value="arrive">Arrivé</SelectItem>
                <SelectItem value="remis">Remis</SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={destinationFilter}
              onValueChange={(value) => {
                setDestinationFilter(value)
                setPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-[155px] rounded-lg border-border bg-background text-xs">
                <SelectValue placeholder="Destination" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes destinations</SelectItem>
                {destinations.map((dest) => (
                  <SelectItem key={dest} value={dest}>
                    {dest}
                  </SelectItem>
                ))}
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
          {paginatedParcels.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-5 py-12 text-center">
              <Package className="size-8 text-muted-foreground/45" />
              <p className="font-heading text-sm font-semibold text-brand-navy">
                Aucun colis trouvé
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Aucun envoi ne correspond aux filtres sélectionnés. Enregistrez
                une nouvelle expédition pour commencer le suivi.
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
                  <Link href="/parcels/new">Nouvelle expédition</Link>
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
                    Expéditeur
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground md:table-cell">
                    Destinataire
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Destination
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground lg:table-cell">
                    Date
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Frais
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
                {paginatedParcels.map((parcel) => (
                  <TableRow
                    key={parcel.id}
                    className="border-b border-border/70 transition-colors hover:bg-muted/35"
                  >
                    <TableCell className="py-3 pl-4 font-mono text-xs font-medium text-brand-navy tabular-nums">
                      <Link
                        href={`/parcels/${parcel.id}`}
                        className="hover:text-brand-orange hover:underline"
                      >
                        {parcel.reference}
                      </Link>
                    </TableCell>
                    <TableCell className="py-3 text-xs">
                      <div className="flex flex-col">
                        <span className="font-medium text-foreground">
                          {parcel.senderName}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                          {parcel.description}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="hidden py-3 text-xs text-foreground md:table-cell">
                      {parcel.recipientName}
                    </TableCell>
                    <TableCell className="py-3 text-xs font-medium text-foreground">
                      {parcel.destination}
                    </TableCell>
                    <TableCell className="hidden py-3 text-xs text-muted-foreground tabular-nums lg:table-cell">
                      {parcel.dateLabel}
                    </TableCell>
                    <TableCell className="py-3 text-xs font-semibold text-brand-navy tabular-nums">
                      {formatMoney(parcel.feeAmount, parcel.feeCurrency)}
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "h-5 rounded-md px-2 text-[10px] font-semibold",
                          STATUS_BADGE_CLASSES[parcel.status]
                        )}
                      >
                        {PARCEL_STATUS_LABELS[parcel.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 pr-4 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        asChild
                        className="h-8 rounded-lg px-2.5 text-xs font-medium text-brand-navy hover:bg-brand-navy/5"
                      >
                        <Link href={`/parcels/${parcel.id}`}>
                          <Eye className="size-3.5" />
                          <span className="hidden sm:inline">Suivi</span>
                        </Link>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>

        {filteredParcels.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row">
            <span className="tabular-nums">
              Affichage de {(currentPage - 1) * PAGE_SIZE + 1} à{" "}
              {Math.min(currentPage * PAGE_SIZE, filteredParcels.length)} sur{" "}
              {filteredParcels.length} colis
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
