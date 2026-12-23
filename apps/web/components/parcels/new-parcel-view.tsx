"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Package,
  User,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { useAppState } from "@/components/providers/app-state-provider"
import {
  AGENCIES,
  formatMoney,
  type AgencyId,
  type Currency,
} from "@/lib/mock/dashboard"
import type { Parcel } from "@/lib/mock/parcels"

const DESTINATIONS = [
  "Kolwezi",
  "Likasi",
  "Lubumbashi",
  "Kasumbalesa",
  "Fungurume",
]

export function NewParcelView() {
  const { selectedAgency, departures, createParcel } = useAppState()

  const defaultAgency: Exclude<AgencyId, "all"> =
    selectedAgency === "all" ? "lsh" : selectedAgency

  const [agencyId, setAgencyId] =
    React.useState<Exclude<AgencyId, "all">>(defaultAgency)
  const [senderName, setSenderName] = React.useState("")
  const [senderPhone, setSenderPhone] = React.useState("")
  const [recipientName, setRecipientName] = React.useState("")
  const [recipientPhone, setRecipientPhone] = React.useState("")
  const [description, setDescription] = React.useState("")
  const [destination, setDestination] = React.useState("Kolwezi")
  const [departureRef, setDepartureRef] = React.useState<string>("none")
  const [feeCurrency, setFeeCurrency] = React.useState<Currency>("CDF")
  const [feeAmount, setFeeAmount] = React.useState("25000")
  const [error, setError] = React.useState<string | null>(null)
  const [createdParcel, setCreatedParcel] = React.useState<Parcel | null>(null)

  const matchingDepartures = React.useMemo(
    () =>
      departures.filter(
        (d) =>
          d.status !== "arrive" &&
          (d.agencyId === agencyId || d.destination === destination)
      ),
    [departures, agencyId, destination]
  )

  const numericFee = Number(feeAmount)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!senderName.trim() || !senderPhone.trim()) {
      setError("Veuillez renseigner le nom et le téléphone de l'expéditeur.")
      return
    }
    if (!recipientName.trim() || !recipientPhone.trim()) {
      setError("Veuillez renseigner le nom et le téléphone du destinataire.")
      return
    }
    if (!description.trim()) {
      setError("Veuillez décrire le contenu du colis.")
      return
    }
    if (!Number.isFinite(numericFee) || numericFee <= 0) {
      setError("Veuillez saisir un montant de frais valide.")
      return
    }

    const parcel = createParcel({
      agencyId,
      senderName,
      senderPhone,
      recipientName,
      recipientPhone,
      description,
      destination,
      departureRef: departureRef === "none" ? null : departureRef,
      feeAmount: Math.round(numericFee),
      feeCurrency,
    })

    setError(null)
    setCreatedParcel(parcel)
  }

  if (createdParcel) {
    return (
      <div className="flex w-full max-w-2xl flex-col gap-5 p-4 sm:p-6">
        <Card className="gap-0 overflow-hidden rounded-xl border border-brand-green/35 bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
          <CardHeader className="border-b border-border bg-brand-green/8 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-green/15 text-brand-green">
                <CheckCircle2 className="size-5" />
              </div>
              <div>
                <CardTitle className="font-heading text-base font-bold text-brand-navy">
                  Expédition enregistrée
                </CardTitle>
                <p className="font-mono text-xs text-muted-foreground tabular-nums">
                  {createdParcel.reference} · {createdParcel.dateLabel}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 p-5 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">Expéditeur</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {createdParcel.senderName}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {createdParcel.senderPhone}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">Destinataire</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {createdParcel.recipientName}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {createdParcel.recipientPhone} · {createdParcel.destination}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/20 px-4 py-3">
              <div>
                <p className="font-medium text-foreground">
                  {createdParcel.description}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {createdParcel.departureRef
                    ? `Départ associé : ${createdParcel.departureRef}`
                    : "En attente d'affectation à un départ"}
                </p>
              </div>
              <span className="font-heading text-base font-bold text-brand-navy tabular-nums">
                {formatMoney(createdParcel.feeAmount, createdParcel.feeCurrency)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                asChild
                className="h-9 rounded-xl bg-brand-orange px-4 text-xs font-semibold text-white hover:bg-brand-orange/90"
              >
                <Link href={`/parcels/${createdParcel.id}`}>
                  Voir le suivi et le reçu
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-9 rounded-xl px-4 text-xs font-medium"
              >
                <Link href="/parcels">Retour aux colis</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div className="flex flex-col gap-2">
        <Link
          href="/parcels"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-brand-navy"
        >
          <ArrowLeft className="size-3.5" />
          Retour aux colis
        </Link>
        <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
          Nouvelle expédition
        </h1>
        <p className="text-xs text-muted-foreground">
          Enregistrez un colis indépendamment des billets passagers avec une
          référence unique et un historique traçable.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 items-start gap-5 lg:grid-cols-3"
      >
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
                <User className="size-4 text-brand-orange" />
                Expéditeur
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="sender-name"
                  className="text-xs font-medium text-foreground"
                >
                  Nom complet / Entreprise *
                </label>
                <Input
                  id="sender-name"
                  value={senderName}
                  onChange={(e) => {
                    setSenderName(e.target.value)
                    setError(null)
                  }}
                  placeholder="Ex. Établissement Kalemba"
                  className="h-9 rounded-lg border-border bg-background text-xs"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="sender-phone"
                  className="text-xs font-medium text-foreground"
                >
                  Téléphone *
                </label>
                <Input
                  id="sender-phone"
                  value={senderPhone}
                  onChange={(e) => {
                    setSenderPhone(e.target.value)
                    setError(null)
                  }}
                  placeholder="+243 99 000 0000"
                  className="h-9 rounded-lg border-border bg-background text-xs"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
                <User className="size-4 text-brand-navy" />
                Destinataire
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="recipient-name"
                  className="text-xs font-medium text-foreground"
                >
                  Nom complet *
                </label>
                <Input
                  id="recipient-name"
                  value={recipientName}
                  onChange={(e) => {
                    setRecipientName(e.target.value)
                    setError(null)
                  }}
                  placeholder="Ex. André Mwanza"
                  className="h-9 rounded-lg border-border bg-background text-xs"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="recipient-phone"
                  className="text-xs font-medium text-foreground"
                >
                  Téléphone *
                </label>
                <Input
                  id="recipient-phone"
                  value={recipientPhone}
                  onChange={(e) => {
                    setRecipientPhone(e.target.value)
                    setError(null)
                  }}
                  placeholder="+243 81 000 0000"
                  className="h-9 rounded-lg border-border bg-background text-xs"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
                <Package className="size-4 text-brand-green" />
                Détails du colis et tarification
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-foreground">
                  Agence de dépôt
                </label>
                <Select
                  value={agencyId}
                  onValueChange={(value) =>
                    setAgencyId(value as Exclude<AgencyId, "all">)
                  }
                >
                  <SelectTrigger className="h-9 w-full rounded-lg border-border bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AGENCIES.map((agency) => (
                      <SelectItem key={agency.id} value={agency.id}>
                        {agency.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-foreground">
                  Destination *
                </label>
                <Select value={destination} onValueChange={setDestination}>
                  <SelectTrigger className="h-9 w-full rounded-lg border-border bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DESTINATIONS.map((dest) => (
                      <SelectItem key={dest} value={dest}>
                        {dest}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label
                  htmlFor="parcel-desc"
                  className="text-xs font-medium text-foreground"
                >
                  Description du colis *
                </label>
                <Input
                  id="parcel-desc"
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value)
                    setError(null)
                  }}
                  placeholder="Ex. Carton de pièces détachées (10 kg)"
                  className="h-9 rounded-lg border-border bg-background text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-xs font-medium text-foreground">
                  Départ associé (facultatif)
                </label>
                <Select value={departureRef} onValueChange={setDepartureRef}>
                  <SelectTrigger className="h-9 w-full rounded-lg border-border bg-background text-xs">
                    <SelectValue placeholder="Affecter plus tard" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      Aucun départ (affecter plus tard)
                    </SelectItem>
                    {matchingDepartures.map((dep) => (
                      <SelectItem key={dep.id} value={dep.reference}>
                        {dep.reference} · {dep.origin} → {dep.destination} (
                        {dep.scheduledTime})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-foreground">
                  Devise
                </label>
                <Select
                  value={feeCurrency}
                  onValueChange={(value) => {
                    const next = value as Currency
                    setFeeCurrency(next)
                    setFeeAmount(next === "CDF" ? "25000" : "10")
                  }}
                >
                  <SelectTrigger className="h-9 w-full rounded-lg border-border bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CDF">CDF (Franc congolais)</SelectItem>
                    <SelectItem value="USD">USD (Dollar américain)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="parcel-fee"
                  className="text-xs font-medium text-foreground"
                >
                  Frais d&apos;expédition ({feeCurrency}) *
                </label>
                <Input
                  id="parcel-fee"
                  type="number"
                  min={1}
                  value={feeAmount}
                  onChange={(e) => {
                    setFeeAmount(e.target.value)
                    setError(null)
                  }}
                  className="h-9 rounded-lg border-border bg-background text-xs tabular-nums"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Card className="sticky top-20 gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="font-heading text-sm font-bold text-brand-navy">
                Confirmation
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 p-5 text-xs">
              <div className="flex flex-col gap-2">
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Destination</span>
                  <span className="font-semibold text-brand-navy">
                    {destination}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Expéditeur</span>
                  <span className="truncate font-medium text-foreground">
                    {senderName.trim() || "—"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Destinataire</span>
                  <span className="truncate font-medium text-foreground">
                    {recipientName.trim() || "—"}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-muted-foreground">Statut initial</span>
                  <span className="font-medium text-foreground">En attente</span>
                </div>
              </div>

              <Separator />

              <div className="flex items-baseline justify-between gap-2">
                <span className="font-heading text-sm font-bold text-brand-navy">
                  Frais à percevoir
                </span>
                <span className="font-heading text-xl font-bold text-brand-navy tabular-nums">
                  {Number.isFinite(numericFee) && numericFee > 0
                    ? formatMoney(Math.round(numericFee), feeCurrency)
                    : "—"}
                </span>
              </div>

              {error && (
                <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 p-3 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <Button
                type="submit"
                className="h-10 w-full rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
              >
                <CheckCircle2 className="size-4" />
                Enregistrer le colis (démo)
              </Button>
              <Button
                type="button"
                variant="outline"
                asChild
                className="h-9 w-full rounded-xl text-xs"
              >
                <Link href="/parcels">Annuler</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  )
}
