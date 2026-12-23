"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  ArrowRight,
  Bus,
  CheckCircle2,
  Package,
  Printer,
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
import { Input } from "@/components/ui/input"
import { useAppState } from "@/components/providers/app-state-provider"
import { AGENCIES, formatMoney } from "@/lib/mock/dashboard"
import { PARCEL_STATUS_LABELS, type ParcelStatus } from "@/lib/mock/parcels"
import { cn } from "@/lib/utils"

const STATUS_SEQUENCE: ParcelStatus[] = [
  "en_attente",
  "charge",
  "en_transit",
  "arrive",
  "remis",
]

const STATUS_BADGE_CLASSES: Record<ParcelStatus, string> = {
  en_attente: "bg-secondary text-brand-navy",
  charge: "bg-brand-orange/15 text-amber-800",
  en_transit: "bg-brand-navy/12 text-brand-navy",
  arrive: "bg-brand-green/15 text-emerald-700",
  remis: "bg-muted text-muted-foreground",
}

const DEFAULT_NOTE_BY_STATUS: Record<ParcelStatus, string> = {
  en_attente: "Colis enregistré en attente de chargement.",
  charge: "Colis chargé dans la soute du véhicule.",
  en_transit: "Départ confirmé, colis en transit vers la destination.",
  arrive: "Colis réceptionné en agence de destination.",
  remis: "Remis au destinataire après vérification d'identité.",
}

export function ParcelDetailView() {
  const params = useParams<{ parcelId: string }>()
  const { parcels, departures, companyProfile, advanceParcelStatus } =
    useAppState()

  const [transitionOpen, setTransitionOpen] = React.useState(false)
  const [note, setNote] = React.useState("")
  const [feedback, setFeedback] = React.useState<string | null>(null)

  const parcel = React.useMemo(
    () => parcels.find((p) => p.id === params.parcelId) ?? null,
    [parcels, params.parcelId]
  )

  if (!parcel) {
    return (
      <div className="flex w-full flex-col items-center justify-center gap-3 p-10 text-center">
        <Package className="size-10 text-muted-foreground/45" />
        <h1 className="font-heading text-lg font-bold text-brand-navy">
          Colis introuvable
        </h1>
        <p className="max-w-sm text-xs text-muted-foreground">
          Cette référence de colis n&apos;est pas présente dans les données de
          démonstration.
        </p>
        <Button asChild variant="outline" size="sm" className="rounded-xl text-xs">
          <Link href="/parcels">
            <ArrowLeft className="size-3.5" />
            Retour aux colis
          </Link>
        </Button>
      </div>
    )
  }

  const agency = AGENCIES.find((a) => a.id === parcel.agencyId)
  const linkedDeparture = parcel.departureRef
    ? departures.find((d) => d.reference === parcel.departureRef) ?? null
    : null
  const currentIdx = STATUS_SEQUENCE.indexOf(parcel.status)
  const nextStatus =
    currentIdx >= 0 && currentIdx < STATUS_SEQUENCE.length - 1
      ? STATUS_SEQUENCE[currentIdx + 1]
      : null

  const openTransitionDialog = () => {
    if (!nextStatus) return
    setNote(DEFAULT_NOTE_BY_STATUS[nextStatus])
    setTransitionOpen(true)
  }

  const confirmTransition = () => {
    if (!nextStatus) return
    advanceParcelStatus(
      parcel.id,
      nextStatus,
      note.trim() || DEFAULT_NOTE_BY_STATUS[nextStatus]
    )
    setFeedback(
      `Statut mis à jour vers « ${PARCEL_STATUS_LABELS[nextStatus]} » (démo).`
    )
    setTransitionOpen(false)
  }

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div className="no-print flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <Link
            href="/parcels"
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-brand-navy"
          >
            <ArrowLeft className="size-3.5" />
            Retour aux colis
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
              Colis {parcel.reference}
            </h1>
            <Badge
              variant="secondary"
              className={cn(
                "h-6 rounded-md px-2 text-[11px] font-semibold",
                STATUS_BADGE_CLASSES[parcel.status]
              )}
            >
              {PARCEL_STATUS_LABELS[parcel.status]}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Déposé le {parcel.dateLabel} · {agency?.name ?? "Agence"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="h-9 rounded-xl text-xs font-medium"
          >
            <Printer className="size-3.5" />
            Imprimer le reçu
          </Button>
          {nextStatus && (
            <Button
              size="sm"
              onClick={openTransitionDialog}
              className="h-9 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
            >
              Passer à « {PARCEL_STATUS_LABELS[nextStatus]} »
              <ArrowRight className="size-3.5" />
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="no-print flex items-center gap-2 rounded-xl border border-brand-green/30 bg-brand-green/10 px-4 py-3 text-xs text-foreground">
          <CheckCircle2 className="size-4 shrink-0 text-brand-green" />
          <p>{feedback}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="no-print flex flex-col gap-5 lg:col-span-2">
          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="font-heading text-sm font-bold text-brand-navy">
                Informations de l&apos;expédition
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 p-5 text-xs sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/25 p-3.5">
                <p className="text-[11px] text-muted-foreground">Expéditeur</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {parcel.senderName}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {parcel.senderPhone}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/25 p-3.5">
                <p className="text-[11px] text-muted-foreground">
                  Destinataire
                </p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {parcel.recipientName}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {parcel.recipientPhone}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Description</p>
                <p className="mt-0.5 font-medium text-foreground">
                  {parcel.description}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">Destination</p>
                <p className="mt-0.5 font-semibold text-brand-navy">
                  {parcel.destination}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  Frais d&apos;expédition
                </p>
                <p className="mt-0.5 font-heading text-base font-bold text-brand-navy tabular-nums">
                  {formatMoney(parcel.feeAmount, parcel.feeCurrency)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-muted-foreground">
                  Départ associé
                </p>
                {parcel.departureRef ? (
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <Bus className="size-3.5 text-brand-orange" />
                    {linkedDeparture ? (
                      <Link
                        href={`/departures/${linkedDeparture.id}`}
                        className="font-mono font-medium text-brand-navy hover:text-brand-orange hover:underline"
                      >
                        {parcel.departureRef}
                      </Link>
                    ) : (
                      <span className="font-mono font-medium text-foreground">
                        {parcel.departureRef}
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="mt-0.5 text-muted-foreground">
                    Non encore affecté
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="font-heading text-sm font-bold text-brand-navy">
                Historique chronologique de suivi
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5">
              <div className="mb-5 grid grid-cols-5 gap-1.5">
                {STATUS_SEQUENCE.map((step, idx) => {
                  const done = idx <= currentIdx
                  return (
                    <div key={step} className="flex flex-col gap-1">
                      <div
                        className={cn(
                          "h-1.5 rounded-full transition-colors",
                          done ? "bg-brand-green" : "bg-muted"
                        )}
                      />
                      <span
                        className={cn(
                          "truncate text-[10px] font-medium",
                          done ? "text-brand-navy" : "text-muted-foreground"
                        )}
                      >
                        {PARCEL_STATUS_LABELS[step]}
                      </span>
                    </div>
                  )
                })}
              </div>

              <ol className="relative flex flex-col gap-4 border-l border-border pl-5">
                {parcel.history.map((entry, index) => (
                  <li key={`${entry.status}-${index}`} className="relative text-xs">
                    <span
                      className={cn(
                        "absolute top-1 -left-[25px] size-2.5 rounded-full ring-4 ring-card",
                        index === parcel.history.length - 1
                          ? "bg-brand-orange"
                          : "bg-brand-green"
                      )}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-brand-navy">
                        {PARCEL_STATUS_LABELS[entry.status]} · {entry.location}
                      </span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {entry.timestamp}
                      </span>
                    </div>
                    <p className="mt-0.5 leading-relaxed text-foreground/90">
                      {entry.note}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      Agent : {entry.agent}
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <article className="flex flex-col gap-2.5 rounded-xl border border-dashed border-border bg-white p-5 font-mono text-[11px] text-brand-navy">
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
                Reçu colis · {companyProfile.name}
              </p>
              <p className="font-sans text-[10px] text-muted-foreground">
                {companyProfile.tagline}
              </p>
            </div>

            <div className="flex flex-col gap-1 border-b border-dashed border-border pb-2.5">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Référence :</span>
                <span className="font-bold tabular-nums">
                  {parcel.reference}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Date dépôt :</span>
                <span className="tabular-nums">{parcel.dateLabel}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Agence :</span>
                <span>{agency?.city ?? "—"}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1 border-b border-dashed border-border pb-2.5">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Expéditeur :</span>
                <span className="truncate font-bold">{parcel.senderName}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Destinataire :</span>
                <span className="truncate font-bold">
                  {parcel.recipientName}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Destination :</span>
                <span className="font-bold">{parcel.destination}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Contenu :</span>
                <span className="truncate text-right">{parcel.description}</span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <div className="flex justify-between gap-2 text-xs font-bold">
                <span>Frais :</span>
                <span className="tabular-nums">
                  {formatMoney(parcel.feeAmount, parcel.feeCurrency)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Départ :</span>
                <span className="tabular-nums">
                  {parcel.departureRef ?? "En attente"}
                </span>
              </div>
            </div>

            <p className="mt-1 border-t border-dashed border-border pt-2 text-center font-sans text-[10px] text-muted-foreground">
              Merci de votre confiance !
            </p>
          </article>
        </div>
      </div>

      <Dialog open={transitionOpen} onOpenChange={setTransitionOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Mettre à jour le statut du colis
            </DialogTitle>
            <DialogDescription>
              Le colis {parcel.reference} va passer de «{" "}
              {PARCEL_STATUS_LABELS[parcel.status]} » à «{" "}
              {nextStatus ? PARCEL_STATUS_LABELS[nextStatus] : ""} ».
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="parcel-status-note"
              className="text-xs font-medium text-foreground"
            >
              Commentaire de traçabilité
            </label>
            <Input
              id="parcel-status-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note de l'agent..."
              className="h-9 rounded-lg border-border bg-background text-xs"
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setTransitionOpen(false)}
              className="h-9 rounded-xl text-xs"
            >
              Annuler
            </Button>
            <Button
              size="sm"
              onClick={confirmTransition}
              className="h-9 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
            >
              <CheckCircle2 className="size-3.5" />
              Confirmer la mise à jour
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
