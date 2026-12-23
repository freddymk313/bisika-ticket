"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  Bus,
  CreditCard,
  Printer,
  Ticket,
  User,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useAppState } from "@/components/providers/app-state-provider"
import { AGENCIES, formatMoney } from "@/lib/mock/dashboard"
import { SALE_STATUS_LABELS } from "@/lib/mock/sales"
import { cn } from "@/lib/utils"

export function SaleDetailView() {
  const params = useParams<{ saleId: string }>()
  const { sales, companyProfile } = useAppState()
  const [isDuplicatePrint, setIsDuplicatePrint] = React.useState(false)

  const sale = React.useMemo(
    () => sales.find((s) => s.id === params.saleId) ?? null,
    [sales, params.saleId]
  )

  if (!sale) {
    return (
      <div className="flex w-full flex-col items-center justify-center gap-3 p-10 text-center">
        <Ticket className="size-10 text-muted-foreground/45" />
        <h1 className="font-heading text-lg font-bold text-brand-navy">
          Vente introuvable
        </h1>
        <p className="max-w-sm text-xs text-muted-foreground">
          Cette référence de vente n&apos;existe pas dans les données de
          démonstration actuelles.
        </p>
        <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
          <Link href="/sales">
            <ArrowLeft className="size-3.5" />
            Retour aux ventes
          </Link>
        </Button>
      </div>
    )
  }

  const agency = AGENCIES.find((a) => a.id === sale.agencyId)

  const handlePrint = (duplicate: boolean) => {
    setIsDuplicatePrint(duplicate)
    window.setTimeout(() => {
      window.print()
    }, 60)
  }

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <Link
            href="/sales"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-brand-navy"
          >
            <ArrowLeft className="size-3.5" />
            Retour aux ventes
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
              Vente {sale.reference}
            </h1>
            <Badge
              variant="secondary"
              className={cn(
                "h-6 rounded-md px-2 text-[11px] font-semibold",
                sale.status === "payee"
                  ? "bg-brand-green/15 text-emerald-700"
                  : "bg-destructive/10 text-destructive"
              )}
            >
              {SALE_STATUS_LABELS[sale.status]}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            {sale.dateLabel} · {agency?.name ?? "Agence"} · Agent :{" "}
            {sale.agentName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePrint(true)}
            className="h-9 rounded-xl text-xs font-medium"
          >
            <Printer className="size-3.5" />
            Réimprimer (Duplicata)
          </Button>
          <Button
            size="sm"
            onClick={() => handlePrint(false)}
            className="h-9 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
          >
            <Printer className="size-3.5" />
            Imprimer les billets
          </Button>
        </div>
      </div>

      <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0 lg:col-span-2">
          <CardHeader className="border-b border-border px-5 py-4">
            <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
              <User className="size-4 text-brand-orange" />
              Passagers et billets individuels ({sale.tickets.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {sale.tickets.map((ticket) => (
              <div
                key={ticket.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="font-semibold text-foreground">
                    N° {ticket.orderNumber} · {ticket.passengerName}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                    Billet : {ticket.reference}
                    {ticket.phone ? ` · ${ticket.phone}` : ""}
                  </p>
                </div>
                <Badge
                  variant="secondary"
                  className="h-5 rounded-md bg-secondary px-2 text-[10px] font-semibold text-brand-navy"
                >
                  Ordre d&apos;enregistrement
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
                <Bus className="size-4 text-brand-navy" />
                Informations de départ
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 p-5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Trajet</span>
                <span className="font-semibold text-brand-navy">
                  {sale.origin} → {sale.destination}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Heure prévue</span>
                <span className="font-medium text-foreground tabular-nums">
                  {sale.scheduledTime}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Référence</span>
                <Link
                  href={`/departures/${sale.departureId}`}
                  className="font-mono font-medium text-brand-navy hover:text-brand-orange hover:underline"
                >
                  {sale.departureRef}
                </Link>
              </div>
            </CardContent>
          </Card>

          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
                <CreditCard className="size-4 text-brand-green" />
                Paiement
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 p-5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Mode</span>
                <span className="font-medium text-foreground">
                  {sale.paymentMethod}
                </span>
              </div>
              {sale.externalRef && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Réf. externe</span>
                  <span className="font-mono text-foreground tabular-nums">
                    {sale.externalRef}
                  </span>
                </div>
              )}
              <Separator className="my-1" />
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-muted-foreground">Total encaissé</span>
                <span className="font-heading text-lg font-bold text-brand-navy tabular-nums">
                  {formatMoney(sale.amount, sale.currency)}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <section aria-label="Aperçu d'impression thermique" className="flex flex-col gap-3">
        <div className="no-print flex items-center justify-between gap-2">
          <h2 className="font-heading text-sm font-bold text-brand-navy">
            Aperçu d&apos;impression thermique (58 mm)
          </h2>
          <span className="text-[11px] text-muted-foreground">
            1 reçu individuel par passager
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sale.tickets.map((ticket) => {
            const unitAmount = Math.round(sale.amount / sale.tickets.length)
            return (
              <article
                key={ticket.id}
                className="flex flex-col gap-2.5 rounded-xl border border-dashed border-border bg-white p-5 font-mono text-[11px] text-brand-navy shadow-none"
              >
                <div className="flex flex-col items-center gap-1 border-b border-dashed border-border pb-3 text-center">
                  <Image
                    src="/images/bisika-logo-light.png"
                    alt="Bisika Ticket"
                    width={140}
                    height={51}
                    unoptimized
                    className="h-9 w-auto object-contain"
                  />
                  <p className="font-sans text-[10px] font-semibold uppercase tracking-wide text-brand-navy">
                    {companyProfile.name}
                  </p>
                  <p className="font-sans text-[10px] text-muted-foreground">
                    {companyProfile.tagline}
                  </p>
                  {isDuplicatePrint && (
                    <span className="mt-1 rounded border border-brand-navy px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      DUPLICATA
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1 border-b border-dashed border-border pb-2.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Billet :</span>
                    <span className="font-bold tabular-nums">
                      {ticket.reference}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Date :</span>
                    <span className="tabular-nums">{sale.dateLabel}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Agence :</span>
                    <span>{agency?.city ?? "—"}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-1 border-b border-dashed border-border pb-2.5">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Trajet :</span>
                    <span className="font-bold">
                      {sale.origin} → {sale.destination}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Départ :</span>
                    <span className="font-bold tabular-nums">
                      {sale.scheduledTime}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Passager :</span>
                    <span className="truncate font-bold">
                      {ticket.passengerName}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">
                      Ordre d&apos;emb. :
                    </span>
                    <span className="font-bold tabular-nums">
                      N° {ticket.orderNumber} (sans siège)
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex justify-between gap-2 text-xs font-bold">
                    <span>Montant :</span>
                    <span className="tabular-nums">
                      {formatMoney(unitAmount, sale.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Paiement :</span>
                    <span>{sale.paymentMethod}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Agent :</span>
                    <span>{sale.agentName}</span>
                  </div>
                </div>

                <p className="mt-1 border-t border-dashed border-border pt-2 text-center font-sans text-[10px] text-muted-foreground">
                  Bon voyage avec {companyProfile.name} !
                </p>
              </article>
            )
          })}
        </div>
      </section>
    </div>
  )
}
