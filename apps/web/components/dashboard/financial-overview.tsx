"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { AlertCircle, CheckCircle2, Wallet } from "lucide-react"
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { formatMoney, type Currency } from "@/lib/mock/dashboard"
import type { AgencyFinanceSummary } from "@/lib/mock/finance"
import { cn } from "@/lib/utils"

const chartConfig = {
  billets: {
    label: "Billets",
    color: "var(--chart-1)",
  },
  colis: {
    label: "Colis",
    color: "var(--chart-2)",
  },
} satisfies ChartConfig

interface FinancialOverviewProps {
  finance: AgencyFinanceSummary
}

export function FinancialOverview({ finance }: FinancialOverviewProps) {
  const [chartCurrency, setChartCurrency] = React.useState<Currency>("CDF")

  const series =
    chartCurrency === "CDF" ? finance.seriesCdf : finance.seriesUsd

  return (
    <Card
      id="section-finance"
      className="gap-0 overflow-hidden rounded-2xl border border-border bg-card py-0 shadow-none ring-0"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
        <div className="flex min-w-0 items-center gap-2">
          <Wallet className="size-4 shrink-0 text-primary" />
          <CardTitle className="truncate font-heading text-base font-semibold text-foreground">
            Activité financière
          </CardTitle>
        </div>
        <Tabs
          value={chartCurrency}
          onValueChange={(value) => setChartCurrency(value as Currency)}
        >
          <TabsList className="h-7 rounded-lg bg-muted p-0.5">
            <TabsTrigger
              value="CDF"
              className="h-6 rounded-md px-2 text-[11px] font-medium"
            >
              CDF
            </TabsTrigger>
            <TabsTrigger
              value="USD"
              className="h-6 rounded-md px-2 text-[11px] font-medium"
            >
              USD
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>

      <CardContent className="flex flex-col gap-4 p-5">
        <div className="h-[180px] w-full">
          <ChartContainer config={chartConfig} className="h-full w-full">
            <BarChart
              data={series}
              margin={{ top: 8, right: 4, left: -12, bottom: 0 }}
              barGap={2}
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
                className="text-[11px]"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={4}
                width={42}
                tickFormatter={(value: number) =>
                  value >= 1_000_000
                    ? `${(value / 1_000_000).toFixed(1)}M`
                    : value >= 1_000
                      ? `${Math.round(value / 1_000)}k`
                      : String(value)
                }
                className="text-[10px]"
              />
              <ChartTooltip
                cursor={{ fill: "var(--muted)", opacity: 0.45 }}
                content={
                  <ChartTooltipContent
                    formatter={(value, name) => (
                      <div className="flex w-full items-center justify-between gap-4">
                        <span className="text-muted-foreground">
                          {name === "billets" ? "Billets" : "Colis"}
                        </span>
                        <span className="font-mono font-medium text-foreground tabular-nums">
                          {formatMoney(Number(value), chartCurrency)}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Bar
                dataKey="billets"
                fill="var(--color-billets)"
                radius={[4, 4, 0, 0]}
                maxBarSize={16}
              />
              <Bar
                dataKey="colis"
                fill="var(--color-colis)"
                radius={[4, 4, 0, 0]}
                maxBarSize={16}
              />
            </BarChart>
          </ChartContainer>
        </div>

        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-[2px] bg-chart-1" />
              Billets
            </span>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-[2px] bg-chart-2" />
              Colis
            </span>
          </div>
          <span>Devise : {chartCurrency}</span>
        </div>

        <Separator />

        <div className="flex flex-col gap-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Billetterie du jour</span>
            <div className="text-right font-medium text-foreground tabular-nums">
              <div>{formatMoney(finance.ticketsRevenueCdf, "CDF")}</div>
              <div className="text-[11px] text-muted-foreground">
                {formatMoney(finance.ticketsRevenueUsd, "USD")}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground">Colis du jour</span>
            <div className="text-right font-medium text-foreground tabular-nums">
              <div>{formatMoney(finance.parcelsRevenueCdf, "CDF")}</div>
              <div className="text-[11px] text-muted-foreground">
                {formatMoney(finance.parcelsRevenueUsd, "USD")}
              </div>
            </div>
          </div>

          <Separator />

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold text-muted-foreground">
              Écart de caisse par devise
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div
                className={cn(
                  "flex items-center justify-between rounded-xl border px-2.5 py-2",
                  finance.varianceCdf !== 0
                    ? "border-destructive/30 bg-destructive/5 text-destructive"
                    : "border-brand-green/25 bg-brand-green/8 text-emerald-700 dark:text-brand-green"
                )}
              >
                <div className="flex items-center gap-1.5">
                  {finance.varianceCdf !== 0 ? (
                    <AlertCircle className="size-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="size-3.5 shrink-0" />
                  )}
                  <span className="font-mono text-[11px] font-semibold tabular-nums">
                    {formatMoney(finance.varianceCdf, "CDF")}
                  </span>
                </div>
              </div>
              <div
                className={cn(
                  "flex items-center justify-between rounded-xl border px-2.5 py-2",
                  finance.varianceUsd !== 0
                    ? "border-destructive/30 bg-destructive/5 text-destructive"
                    : "border-brand-green/25 bg-brand-green/8 text-emerald-700 dark:text-brand-green"
                )}
              >
                <div className="flex items-center gap-1.5">
                  {finance.varianceUsd !== 0 ? (
                    <AlertCircle className="size-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="size-3.5 shrink-0" />
                  )}
                  <span className="font-mono text-[11px] font-semibold tabular-nums">
                    {formatMoney(finance.varianceUsd, "USD")}
                  </span>
                </div>
              </div>
            </div>
            {finance.varianceNote && (
              <p className="text-[11px] leading-snug text-muted-foreground">
                {finance.varianceNote}
              </p>
            )}
          </div>
        </div>

        <p className="text-[11px] text-muted-foreground">
          Les montants en CDF et USD sont toujours suivis séparément.
        </p>
      </CardContent>
    </Card>
  )
}
