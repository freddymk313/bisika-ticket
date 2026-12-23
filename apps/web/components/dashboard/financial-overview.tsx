"use client"

import * as React from "react"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  XAxis,
  YAxis,
} from "recharts"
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
import { formatMoney, type Currency } from "@/lib/mock/dashboard"
import type { AgencyFinanceSummary } from "@/lib/mock/finance"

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

interface FinancialOverviewProps {
  finance: AgencyFinanceSummary
}

export function FinancialOverview({ finance }: FinancialOverviewProps) {
  const [chartCurrency, setChartCurrency] = React.useState<Currency>("CDF")

  const series =
    chartCurrency === "CDF" ? finance.seriesCdf : finance.seriesUsd

  return (
    <Card
      id="section-sales"
      className="h-full gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 md:py-4 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0"
    >
      <CardHeader className="flex flex-col gap-3 px-5 pt-5 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <CardTitle className="font-heading text-base font-bold text-brand-navy">
            Évolution des ventes
          </CardTitle>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-brand-navy" />
              Billets
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2 rounded-full bg-brand-orange" />
              Colis
            </span>
          </div>
        </div>

        <Tabs
          value={chartCurrency}
          onValueChange={(value) => setChartCurrency(value as Currency)}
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
      </CardHeader>

      <CardContent className="px-5 pt-2 pb-5">
        <div className="h-[260px] w-full sm:h-[290px]">
          <ChartContainer config={chartConfig} className="h-full w-full">
            <AreaChart
              data={series}
              margin={{ top: 12, right: 12, left: -8, bottom: 0 }}
            >
              <defs>
                <linearGradient id="bisikaSalesFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--brand-navy)"
                    stopOpacity={0.2}
                  />
                  <stop
                    offset="95%"
                    stopColor="var(--brand-navy)"
                    stopOpacity={0.01}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                vertical={false}
                strokeDasharray="3 3"
                className="stroke-border"
              />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                className="text-xs"
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tickMargin={6}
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
                          {formatMoney(Number(value), chartCurrency)}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Area
                type="monotone"
                dataKey="billets"
                stroke="var(--brand-navy)"
                strokeWidth={2.5}
                fill="url(#bisikaSalesFill)"
                dot={{ r: 3.5, fill: "var(--brand-navy)", strokeWidth: 0 }}
                activeDot={{ r: 5, fill: "var(--brand-navy)" }}
              />
              <Line
                type="monotone"
                dataKey="colis"
                stroke="var(--brand-orange)"
                strokeWidth={2.25}
                dot={{ r: 3, fill: "var(--brand-orange)", strokeWidth: 0 }}
                activeDot={{ r: 5, fill: "var(--brand-orange)" }}
              />
            </AreaChart>
          </ChartContainer>
        </div>
      </CardContent>
    </Card>
  )
}
