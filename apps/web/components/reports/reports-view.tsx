"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Download,
  FileText,
  Package,
  Ticket,
} from "lucide-react"
import { KpiCard } from "@/components/dashboard/kpi-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAppState } from "@/components/providers/app-state-provider"
import {
  AGENCIES,
  KPI_BY_AGENCY,
  formatMoney,
  type AgencyId,
  type Currency,
} from "@/lib/mock/dashboard"
import { FINANCE_BY_AGENCY } from "@/lib/mock/finance"

type PeriodFilter = "today" | "week" | "month"

const PERIOD_MULTIPLIER: Record<PeriodFilter, number> = {
  today: 1,
  week: 7,
  month: 30,
}

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  today: "Aujourd'hui",
  week: "7 derniers jours",
  month: "30 derniers jours",
}

const chartConfig = {
  billets: {
    label: "Billets",
    color: "var(--brand-navy)",
  },
  colis: {
    label: "Colis",
    color: "var(--brand-orange)",
  },
} satisfies ChartConfig

export function ReportsView() {
  const { selectedAgency, setSelectedAgency } = useAppState()
  const [period, setPeriod] = React.useState<PeriodFilter>("week")
  const [currency, setCurrency] = React.useState<Currency>("CDF")
  const [feedback, setFeedback] = React.useState<string | null>(null)

  const kpi = KPI_BY_AGENCY[selectedAgency]
  const finance = FINANCE_BY_AGENCY[selectedAgency]
  const mult = PERIOD_MULTIPLIER[period]

  const totalTickets = Math.round(kpi.ticketsSold * (period === "today" ? 1 : mult * 0.85))
  const totalParcels = Math.round(kpi.parcelsRegistered * (period === "today" ? 1 : mult * 0.82))
  const totalDepartures = Math.round(kpi.departuresTotal * (period === "today" ? 1 : mult * 0.9))

  const ticketsCdf = Math.round(finance.ticketsRevenueCdf * (period === "today" ? 1 : mult * 0.86))
  const parcelsCdf = Math.round(finance.parcelsRevenueCdf * (period === "today" ? 1 : mult * 0.84))
  const ticketsUsd = Math.round(finance.ticketsRevenueUsd * (period === "today" ? 1 : mult * 0.86))
  const parcelsUsd = Math.round(finance.parcelsRevenueUsd * (period === "today" ? 1 : mult * 0.84))

  const series = currency === "CDF" ? finance.seriesCdf : finance.seriesUsd
  const variance = currency === "CDF" ? finance.varianceCdf : finance.varianceUsd

  const agencyLabel =
    selectedAgency === "all"
      ? "Toutes les agences"
      : AGENCIES.find((a) => a.id === selectedAgency)?.name ?? selectedAgency

  const handleExportCsv = () => {
    const rows = [
      ["Rapport Bisika Ticket", agencyLabel, PERIOD_LABELS[period], `Devise: ${currency}`],
      [],
      ["Jour", `Billets (${currency})`, `Colis (${currency})`, `Total (${currency})`],
      ...series.map((point) => [
        point.day,
        String(point.billets),
        String(point.colis),
        String(point.billets + point.colis),
      ]),
    ]
    const csv = rows.map((row) => row.join(";")).join("\n")
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `rapport-bisika-${selectedAgency}-${currency.toLowerCase()}.csv`
    link.click()
    URL.revokeObjectURL(url)
    setFeedback(`Export CSV généré pour ${agencyLabel} (${currency}).`)
  }

  const handleExportPdf = () => {
    setFeedback("Ouverture de l'aperçu d'impression PDF du rapport...")
    window.setTimeout(() => {
      window.print()
    }, 100)
  }

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
            Rapports d&apos;exploitation
          </h1>
          <p className="text-xs text-muted-foreground">
            Recettes billets, colis et écarts de caisse présentés séparément en
            CDF et USD (aucune conversion implicite).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            className="h-9 rounded-xl text-xs font-medium"
          >
            <Download className="size-3.5" />
            Exporter CSV
          </Button>
          <Button
            size="sm"
            onClick={handleExportPdf}
            className="h-9 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
          >
            <FileText className="size-3.5" />
            Exporter PDF
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="no-print flex items-center justify-between gap-2 rounded-xl border border-brand-green/30 bg-brand-green/10 px-4 py-3 text-xs text-foreground">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-brand-green" />
            <p>{feedback}</p>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Fermer
          </button>
        </div>
      )}

      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-[0_1px_2px_rgba(11,45,91,0.04)]">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={selectedAgency}
            onValueChange={(value) => setSelectedAgency(value as AgencyId)}
          >
            <SelectTrigger className="h-9 w-[190px] rounded-lg border-border bg-background text-xs">
              <SelectValue placeholder="Agence" />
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

          <Select
            value={period}
            onValueChange={(value) => setPeriod(value as PeriodFilter)}
          >
            <SelectTrigger className="h-9 w-[170px] rounded-lg border-border bg-background text-xs">
              <SelectValue placeholder="Période" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="today">Aujourd&apos;hui</SelectItem>
              <SelectItem value="week">7 derniers jours</SelectItem>
              <SelectItem value="month">30 derniers jours</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <Tabs
          value={currency}
          onValueChange={(value) => setCurrency(value as Currency)}
        >
          <TabsList className="h-8 rounded-lg bg-muted p-0.5">
            <TabsTrigger
              value="CDF"
              className="h-7 rounded-md px-3 text-xs font-medium"
            >
              CDF
            </TabsTrigger>
            <TabsTrigger
              value="USD"
              className="h-7 rounded-md px-3 text-xs font-medium"
            >
              USD
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      <section
        aria-label="Indicateurs de synthèse"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <KpiCard
          title="Billets vendus"
          value={totalTickets}
          delta={PERIOD_LABELS[period]}
          deltaTone="neutral"
          icon={Ticket}
          iconTone="navy"
        />
        <KpiCard
          title="Colis enregistrés"
          value={totalParcels}
          delta={PERIOD_LABELS[period]}
          deltaTone="neutral"
          icon={Package}
          iconTone="orange"
        />
        <KpiCard
          title="Départs opérés"
          value={totalDepartures}
          delta={agencyLabel}
          deltaTone="positive"
          icon={Bus}
          iconTone="green"
        />
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0 lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
            <div>
              <CardTitle className="font-heading text-sm font-bold text-brand-navy">
                Recettes journalières ({currency})
              </CardTitle>
              <p className="text-[11px] text-muted-foreground">
                Comparaison billets passagers vs colis · {agencyLabel}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-brand-navy" />
                Billets
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-brand-orange" />
                Colis
              </span>
            </div>
          </CardHeader>
          <CardContent className="p-5">
            <div className="h-[260px] w-full">
              <ChartContainer config={chartConfig} className="h-full w-full">
                <BarChart
                  data={series}
                  margin={{ top: 8, right: 8, left: -8, bottom: 0 }}
                >
                  <CartesianGrid
                    vertical={false}
                    strokeDasharray="3 3"
                    className="stroke-border"
                  />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    className="text-xs"
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={46}
                    tickFormatter={(value: number) =>
                      value >= 1_000_000
                        ? `${(value / 1_000_000).toFixed(1)}M`
                        : value >= 1_000
                          ? `${Math.round(value / 1_000)}k`
                          : String(value)
                    }
                    className="text-[11px]"
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        formatter={(value, name) => (
                          <div className="flex w-full items-center justify-between gap-4">
                            <span className="text-muted-foreground">
                              {name === "billets" ? "Billets" : "Colis"}
                            </span>
                            <span className="font-mono font-medium text-foreground tabular-nums">
                              {formatMoney(Number(value), currency)}
                            </span>
                          </div>
                        )}
                      />
                    }
                  />
                  <Bar
                    dataKey="billets"
                    fill="var(--brand-navy)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="colis"
                    fill="var(--brand-orange)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0 lg:col-span-1">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="font-heading text-sm font-bold text-brand-navy">
              Contrôle de caisse
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 p-5 text-xs">
            <div>
              <p className="text-[11px] text-muted-foreground">
                Session de référence
              </p>
              <p className="mt-0.5 font-mono font-semibold text-brand-navy tabular-nums">
                {finance.sessionRef}
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted/30 p-3.5">
              <p className="text-[11px] text-muted-foreground">
                Écart constaté ({currency})
              </p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="font-heading text-lg font-bold text-brand-navy tabular-nums">
                  {formatMoney(variance, currency)}
                </span>
                <Badge
                  variant="secondary"
                  className={
                    variance === 0
                      ? "h-5 rounded-md bg-brand-green/15 px-2 text-[10px] font-semibold text-emerald-700"
                      : "h-5 rounded-md bg-brand-orange/15 px-2 text-[10px] font-semibold text-amber-800"
                  }
                >
                  {variance === 0 ? "Équilibrée" : "À vérifier"}
                </Badge>
              </div>
            </div>

            {finance.varianceNote ? (
              <div className="flex items-start gap-2 rounded-xl border border-brand-orange/40 bg-accent p-3 text-xs text-foreground">
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-brand-orange" />
                <p className="leading-relaxed">{finance.varianceNote}</p>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-xl border border-brand-green/30 bg-brand-green/10 p-3 text-xs text-foreground">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-green" />
                <p>Aucun écart de caisse signalé pour cette agence.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
        <CardHeader className="border-b border-border px-5 py-4">
          <CardTitle className="font-heading text-sm font-bold text-brand-navy">
            Ventilation financière par devise ({PERIOD_LABELS[period]})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                <TableHead className="h-10 pl-5 text-xs font-semibold text-muted-foreground">
                  Catégorie
                </TableHead>
                <TableHead className="h-10 text-right text-xs font-semibold text-muted-foreground">
                  Montant CDF
                </TableHead>
                <TableHead className="h-10 pr-5 text-right text-xs font-semibold text-muted-foreground">
                  Montant USD
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow className="border-b border-border/70">
                <TableCell className="py-3 pl-5 text-xs font-medium text-foreground">
                  Recettes billets passagers
                </TableCell>
                <TableCell className="py-3 text-right text-xs font-semibold text-brand-navy tabular-nums">
                  {formatMoney(ticketsCdf, "CDF")}
                </TableCell>
                <TableCell className="py-3 pr-5 text-right text-xs font-semibold text-brand-navy tabular-nums">
                  {formatMoney(ticketsUsd, "USD")}
                </TableCell>
              </TableRow>
              <TableRow className="border-b border-border/70">
                <TableCell className="py-3 pl-5 text-xs font-medium text-foreground">
                  Recettes expéditions colis
                </TableCell>
                <TableCell className="py-3 text-right text-xs font-semibold text-brand-navy tabular-nums">
                  {formatMoney(parcelsCdf, "CDF")}
                </TableCell>
                <TableCell className="py-3 pr-5 text-right text-xs font-semibold text-brand-navy tabular-nums">
                  {formatMoney(parcelsUsd, "USD")}
                </TableCell>
              </TableRow>
              <TableRow className="bg-muted/25 font-semibold hover:bg-muted/25">
                <TableCell className="py-3 pl-5 text-xs font-bold text-brand-navy">
                  Total par devise (non cumulé)
                </TableCell>
                <TableCell className="py-3 text-right text-xs font-bold text-brand-navy tabular-nums">
                  {formatMoney(ticketsCdf + parcelsCdf, "CDF")}
                </TableCell>
                <TableCell className="py-3 pr-5 text-right text-xs font-bold text-brand-navy tabular-nums">
                  {formatMoney(ticketsUsd + parcelsUsd, "USD")}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
