"use client"

import * as React from "react"
import Link from "next/link"
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
  Search,
  Ticket,
  Wallet,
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
import { SALE_STATUS_LABELS, type PaymentMethod } from "@/lib/mock/sales"
import { cn } from "@/lib/utils"

const PAGE_SIZE = 6

export function SalesListView() {
  const { sales, selectedAgency, setSelectedAgency } = useAppState()

  const [search, setSearch] = React.useState("")
  const [dateFilter, setDateFilter] = React.useState<string>("all")
  const [paymentFilter, setPaymentFilter] = React.useState<
    "all" | PaymentMethod
  >("all")
  const [page, setPage] = React.useState(1)

  const uniqueDates = React.useMemo(() => {
    const set = new Set(sales.map((s) => s.dateIso))
    return Array.from(set).sort().reverse()
  }, [sales])

  const filteredSales = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return sales.filter((sale) => {
      if (selectedAgency !== "all" && sale.agencyId !== selectedAgency) {
        return false
      }
      if (dateFilter !== "all" && sale.dateIso !== dateFilter) {
        return false
      }
      if (paymentFilter !== "all" && sale.paymentMethod !== paymentFilter) {
        return false
      }
      if (q) {
        const passengerNames = sale.tickets
          .map((t) => t.passengerName.toLowerCase())
          .join(" ")
        const ticketRefs = sale.tickets
          .map((t) => t.reference.toLowerCase())
          .join(" ")
        const haystack =
          `${sale.reference} ${sale.origin} ${sale.destination} ${sale.agentName} ${sale.departureRef} ${passengerNames} ${ticketRefs}`.toLowerCase()
        if (!haystack.includes(q)) return false
      }
      return true
    })
  }, [sales, selectedAgency, dateFilter, paymentFilter, search])

  const summary = React.useMemo(() => {
    const valid = filteredSales.filter((s) => s.status === "payee")
    const ticketsCount = valid.reduce((sum, s) => sum + s.tickets.length, 0)
    const revenueCdf = valid
      .filter((s) => s.currency === "CDF")
      .reduce((sum, s) => sum + s.amount, 0)
    const revenueUsd = valid
      .filter((s) => s.currency === "USD")
      .reduce((sum, s) => sum + s.amount, 0)
    return {
      ticketsCount,
      salesCount: valid.length,
      revenueCdf,
      revenueUsd,
    }
  }, [filteredSales])

  const totalPages = Math.max(1, Math.ceil(filteredSales.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedSales = filteredSales.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  )

  const hasFilters =
    search.trim().length > 0 ||
    dateFilter !== "all" ||
    paymentFilter !== "all"

  const resetFilters = () => {
    setSearch("")
    setDateFilter("all")
    setPaymentFilter("all")
    setPage(1)
  }

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
            Ventes de billets
          </h1>
          <p className="text-xs text-muted-foreground">
            Historique des ventes passagers · 1 billet individuel par voyageur,
            sans attribution de siège.
          </p>
        </div>
        <Button
          asChild
          className="h-9 rounded-xl bg-brand-orange px-4 text-xs font-semibold text-white hover:bg-brand-orange/90"
        >
          <Link href="/sales/new">
            <Plus className="size-4" />
            Nouvelle vente
          </Link>
        </Button>
      </div>

      <section
        aria-label="Synthèse des ventes"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <KpiCard
          title="Billets émis"
          value={summary.ticketsCount}
          delta={`${summary.salesCount} vente${summary.salesCount > 1 ? "s" : ""} validée${summary.salesCount > 1 ? "s" : ""}`}
          deltaTone="neutral"
          icon={Ticket}
          iconTone="navy"
        />
        <KpiCard
          title="Recettes CDF"
          value={formatMoney(summary.revenueCdf, "CDF")}
          delta="Devise séparée"
          deltaTone="positive"
          icon={Banknote}
          iconTone="green"
        />
        <KpiCard
          title="Recettes USD"
          value={formatMoney(summary.revenueUsd, "USD")}
          delta="Devise séparée"
          deltaTone="positive"
          icon={Wallet}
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
              placeholder="Référence, passager, trajet, agent..."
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
              value={dateFilter}
              onValueChange={(value) => {
                setDateFilter(value)
                setPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-[150px] rounded-lg border-border bg-background text-xs">
                <SelectValue placeholder="Date" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Toutes les dates</SelectItem>
                {uniqueDates.map((iso) => (
                  <SelectItem key={iso} value={iso}>
                    {new Intl.DateTimeFormat("fr-FR", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    }).format(new Date(`${iso}T12:00:00`))}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={paymentFilter}
              onValueChange={(value) => {
                setPaymentFilter(value as "all" | PaymentMethod)
                setPage(1)
              }}
            >
              <SelectTrigger className="h-9 w-[155px] rounded-lg border-border bg-background text-xs">
                <SelectValue placeholder="Paiement" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous paiements</SelectItem>
                <SelectItem value="Espèces">Espèces</SelectItem>
                <SelectItem value="Mobile Money">Mobile Money</SelectItem>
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
          {paginatedSales.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-5 py-12 text-center">
              <Ticket className="size-8 text-muted-foreground/45" />
              <p className="font-heading text-sm font-semibold text-brand-navy">
                Aucune vente trouvée
              </p>
              <p className="max-w-sm text-xs text-muted-foreground">
                Modifiez vos filtres de recherche ou enregistrez une nouvelle
                vente au guichet.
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
                  <Link href="/sales/new">Nouvelle vente</Link>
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
                    Passager(s)
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground md:table-cell">
                    Trajet
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground lg:table-cell">
                    Départ
                  </TableHead>
                  <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                    Montant
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground sm:table-cell">
                    Paiement
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground xl:table-cell">
                    Agent
                  </TableHead>
                  <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground lg:table-cell">
                    Date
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
                {paginatedSales.map((sale) => {
                  const firstPassenger =
                    sale.tickets[0]?.passengerName ?? "—"
                  const extraCount = Math.max(0, sale.tickets.length - 1)
                  return (
                    <TableRow
                      key={sale.id}
                      className="border-b border-border/70 transition-colors hover:bg-muted/35"
                    >
                      <TableCell className="py-3 pl-4 font-mono text-xs font-medium text-brand-navy tabular-nums">
                        <Link
                          href={`/sales/${sale.id}`}
                          className="hover:text-brand-orange hover:underline"
                        >
                          {sale.reference}
                        </Link>
                      </TableCell>
                      <TableCell className="py-3 text-xs">
                        <div className="flex flex-col">
                          <span className="font-medium text-foreground">
                            {firstPassenger}
                          </span>
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {extraCount > 0
                              ? `+${extraCount} autre${extraCount > 1 ? "s" : ""} · ${sale.tickets.length} billets`
                              : "1 billet individuel"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="hidden py-3 text-xs text-foreground md:table-cell">
                        {sale.origin} → {sale.destination}
                      </TableCell>
                      <TableCell className="hidden py-3 text-xs tabular-nums lg:table-cell">
                        <span className="font-medium text-foreground">
                          {sale.scheduledTime}
                        </span>
                      </TableCell>
                      <TableCell className="py-3 text-xs font-semibold text-brand-navy tabular-nums">
                        {formatMoney(sale.amount, sale.currency)}
                      </TableCell>
                      <TableCell className="hidden py-3 text-xs text-muted-foreground sm:table-cell">
                        {sale.paymentMethod}
                      </TableCell>
                      <TableCell className="hidden py-3 text-xs text-muted-foreground xl:table-cell">
                        {sale.agentName}
                      </TableCell>
                      <TableCell className="hidden py-3 text-xs text-muted-foreground tabular-nums lg:table-cell">
                        {sale.dateLabel}
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge
                          variant="secondary"
                          className={cn(
                            "h-5 rounded-md px-2 text-[10px] font-semibold",
                            sale.status === "payee"
                              ? "bg-brand-green/15 text-emerald-700"
                              : "bg-destructive/10 text-destructive"
                          )}
                        >
                          {SALE_STATUS_LABELS[sale.status]}
                        </Badge>
                      </TableCell>
                      <TableCell className="py-3 pr-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          asChild
                          className="h-8 rounded-lg px-2.5 text-xs font-medium text-brand-navy hover:bg-brand-navy/5 hover:text-brand-navy"
                        >
                          <Link href={`/sales/${sale.id}`}>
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

        {filteredSales.length > 0 && (
          <div className="flex flex-col items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row">
            <span className="tabular-nums">
              Affichage de {(currentPage - 1) * PAGE_SIZE + 1} à{" "}
              {Math.min(currentPage * PAGE_SIZE, filteredSales.length)} sur{" "}
              {filteredSales.length} vente{filteredSales.length > 1 ? "s" : ""}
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
