"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  Bus,
  CheckCircle2,
  Clock,
  Package,
  Plus,
  Users,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAppState } from "@/components/providers/app-state-provider"
import { AGENCIES, formatMoney } from "@/lib/mock/dashboard"
import {
  DEPARTURE_STATUS_LABELS,
  type DepartureStatus,
} from "@/lib/mock/departures"
import { PARCEL_STATUS_LABELS } from "@/lib/mock/parcels"
import { cn } from "@/lib/utils"

const STATUS_BADGE_CLASSES: Record<DepartureStatus, string> = {
  prevu: "bg-secondary text-brand-navy",
  en_chargement: "bg-brand-orange/15 text-amber-800",
  pret_au_depart: "bg-brand-green/15 text-emerald-700",
  parti: "bg-brand-navy/12 text-brand-navy",
  arrive: "bg-muted text-muted-foreground",
}

const NEXT_ACTION_CONFIG: Partial<
  Record<
    DepartureStatus,
    { nextStatus: DepartureStatus; label: string; title: string; description: string }
  >
> = {
  prevu: {
    nextStatus: "pret_au_depart",
    label: "Marquer « Prêt au départ »",
    title: "Passer le départ à « Prêt au départ »",
    description:
      "Le véhicule sera marqué prêt pour l'embarquement final. Le départ réel restera soumis à une confirmation humaine explicite.",
  },
  en_chargement: {
    nextStatus: "pret_au_depart",
    label: "Marquer « Prêt au départ »",
    title: "Passer le départ à « Prêt au départ »",
    description:
      "L'heure prévue approche ou le chargement est terminé. Le départ physique ne sera confirmé qu'à l'étape suivante.",
  },
  pret_au_depart: {
    nextStatus: "parti",
    label: "Confirmer le départ réel",
    title: "Confirmer le départ réel (Parti)",
    description:
      "Confirmation humaine obligatoire : en validant cette action, vous attestez que le bus a physiquement quitté l'agence.",
  },
  parti: {
    nextStatus: "arrive",
    label: "Confirmer l'arrivée",
    title: "Confirmer l'arrivée du véhicule",
    description:
      "Le départ passera au statut « Arrivé » et clôturera le suivi de cette rotation.",
  },
}

export function DepartureDetailView() {
  const params = useParams<{ departureId: string }>()
  const { departures, parcels, updateDepartureStatus } = useAppState()

  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [feedback, setFeedback] = React.useState<string | null>(null)

  const departure = React.useMemo(
    () => departures.find((d) => d.id === params.departureId) ?? null,
    [departures, params.departureId]
  )

  const associatedParcels = React.useMemo(() => {
    if (!departure) return []
    return parcels.filter((p) => p.departureRef === departure.reference)
  }, [departure, parcels])

  const orderedPassengers = React.useMemo(() => {
    if (!departure) return []
    return [...departure.recentPassengers].sort(
      (a, b) => a.orderNumber - b.orderNumber
    )
  }, [departure])

  if (!departure) {
    return (
      <div className="flex w-full flex-col items-center justify-center gap-3 p-10 text-center">
        <Bus className="size-10 text-muted-foreground/45" />
        <h1 className="font-heading text-lg font-bold text-brand-navy">
          Départ introuvable
        </h1>
        <p className="max-w-sm text-xs text-muted-foreground">
          Cette référence de départ n&apos;existe pas dans les données actuelles.
        </p>
        <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
          <Link href="/departures">
            <ArrowLeft className="size-3.5" />
            Retour aux départs
          </Link>
        </Button>
      </div>
    )
  }

  const agency = AGENCIES.find((a) => a.id === departure.agencyId)
  const occupancyPct =
    departure.capacity > 0
      ? Math.min(
          100,
          Math.round((departure.passengersCount / departure.capacity) * 100)
        )
      : 0
  const nextAction = NEXT_ACTION_CONFIG[departure.status]

  const handleConfirmStatus = () => {
    if (!nextAction) return
    updateDepartureStatus(departure.id, nextAction.nextStatus)
    setFeedback(
      `Départ ${departure.reference} confirmé au statut « ${DEPARTURE_STATUS_LABELS[nextAction.nextStatus]} » (démo).`
    )
    setConfirmOpen(false)
  }

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <Link
            href="/departures"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-brand-navy"
          >
            <ArrowLeft className="size-3.5" />
            Retour aux départs
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
              {departure.origin} → {departure.destination}
            </h1>
            <Badge
              variant="secondary"
              className={cn(
                "h-6 rounded-md px-2 text-[11px] font-semibold",
                STATUS_BADGE_CLASSES[departure.status]
              )}
            >
              {DEPARTURE_STATUS_LABELS[departure.status]}
            </Badge>
          </div>
          <p className="font-mono text-xs text-muted-foreground tabular-nums">
            {departure.reference} · {agency?.name ?? "Agence"} · Heure prévue{" "}
            {departure.scheduledTime}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {departure.status !== "parti" && departure.status !== "arrive" && (
            <Button
              variant="outline"
              size="sm"
              asChild
              className="h-9 rounded-xl text-xs font-medium"
            >
              <Link href="/sales/new">
                <Plus className="size-3.5" />
                Vendre un billet
              </Link>
            </Button>
          )}
          {nextAction && (
            <Button
              size="sm"
              onClick={() => setConfirmOpen(true)}
              className="h-9 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
            >
              <CheckCircle2 className="size-3.5" />
              {nextAction.label}
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-brand-green/30 bg-brand-green/10 px-4 py-3 text-xs text-foreground">
          <CheckCircle2 className="size-4 shrink-0 text-brand-green" />
          <p>{feedback}</p>
        </div>
      )}

      {departure.status === "pret_au_depart" && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-brand-orange/40 bg-accent p-4 sm:flex-row sm:items-center">
          <div className="text-xs">
            <p className="font-semibold text-brand-navy">
              Confirmation humaine obligatoire
            </p>
            <p className="mt-0.5 text-muted-foreground">
              {departure.readyReason === "capacity_reached"
                ? "Le bus a atteint sa capacité maximale."
                : "L'heure programmée est atteinte."}{" "}
              Un responsable autorisé doit valider le départ réel.
            </p>
          </div>
          <Button
            size="sm"
            onClick={() => setConfirmOpen(true)}
            className="h-9 shrink-0 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
          >
            <CheckCircle2 className="size-3.5" />
            Confirmer « Parti »
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="gap-0 rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="size-4 text-brand-navy" />
            <span>Horaire et tarifs</span>
          </div>
          <p className="mt-2 font-heading text-2xl font-bold text-brand-navy tabular-nums">
            {departure.scheduledTime}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {formatMoney(departure.fareCdf, "CDF")} ·{" "}
            {formatMoney(departure.fareUsd, "USD")}
          </p>
        </Card>

        <Card className="gap-0 rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Users className="size-4 text-brand-orange" />
            <span>Occupation opérationnelle</span>
          </div>
          <p className="mt-2 font-heading text-2xl font-bold text-brand-navy tabular-nums">
            {departure.passengersCount} / {departure.capacity}{" "}
            <span className="text-sm font-semibold text-muted-foreground">
              ({occupancyPct} %)
            </span>
          </p>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-brand-green transition-all"
              style={{ width: `${occupancyPct}%` }}
            />
          </div>
        </Card>

        <Card className="gap-0 rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Bus className="size-4 text-brand-green" />
            <span>Véhicule et chauffeur</span>
          </div>
          <p className="mt-2 font-heading text-lg font-bold text-brand-navy">
            {departure.vehicleCode} · {departure.plateNumber}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Chauffeur : {departure.driverName}
          </p>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
            <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
              <Users className="size-4 text-brand-orange" />
              Manifeste passagers (ordre d&apos;enregistrement)
            </CardTitle>
            <span className="text-[11px] text-muted-foreground">
              Sans siège
            </span>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {orderedPassengers.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-muted-foreground">
                Aucun passager enregistré pour le moment.
              </div>
            ) : (
              orderedPassengers.map((passenger) => (
                <div
                  key={passenger.ticketRef}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      N° {passenger.orderNumber} · {passenger.passengerName}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {passenger.ticketRef}
                      {passenger.phone ? ` · ${passenger.phone}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {passenger.paymentMethod}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
            <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
              <Package className="size-4 text-brand-navy" />
              Colis affectés ({associatedParcels.length})
            </CardTitle>
            <Link
              href="/parcels/new"
              className="text-xs font-medium text-brand-navy/80 hover:text-brand-orange"
            >
              + Ajouter
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-border p-0">
            {associatedParcels.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-muted-foreground">
                Aucun colis affecté à ce départ pour le moment.
              </div>
            ) : (
              associatedParcels.map((parcel) => (
                <Link
                  key={parcel.id}
                  href={`/parcels/${parcel.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-xs transition-colors hover:bg-muted/35"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-brand-navy">
                      {parcel.reference} · {parcel.recipientName}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {parcel.description}
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className="h-5 shrink-0 rounded-md bg-secondary px-2 text-[10px] font-semibold text-brand-navy"
                  >
                    {PARCEL_STATUS_LABELS[parcel.status]}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{nextAction?.title}</DialogTitle>
            <DialogDescription>{nextAction?.description}</DialogDescription>
          </DialogHeader>
          <div className="rounded-xl border border-border bg-muted/35 p-3.5 text-xs">
            <p className="font-heading text-sm font-bold text-brand-navy">
              {departure.origin} → {departure.destination}
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground tabular-nums">
              {departure.reference} · {departure.scheduledTime}
            </p>
            <p className="mt-1.5 text-foreground tabular-nums">
              {departure.passengersCount} / {departure.capacity} passagers ·{" "}
              {departure.parcelsCount} colis · {departure.vehicleCode}
            </p>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmOpen(false)}
              className="h-9 rounded-xl text-xs"
            >
              Annuler
            </Button>
            <Button
              size="sm"
              onClick={handleConfirmStatus}
              className="h-9 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
            >
              <CheckCircle2 className="size-3.5" />
              Confirmer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
