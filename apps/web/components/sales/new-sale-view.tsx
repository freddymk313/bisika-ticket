"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowLeft,
  Bus,
  CheckCircle2,
  Plus,
  Printer,
  Trash2,
  Users,
} from "lucide-react"
import { Badge } from "@/components/ui/badge"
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
import { formatMoney, type Currency } from "@/lib/mock/dashboard"
import { DEPARTURE_STATUS_LABELS } from "@/lib/mock/departures"
import type { PaymentMethod, SaleRecord } from "@/lib/mock/sales"

type PassengerDraft = {
  id: string
  fullName: string
  phone: string
}

export function NewSaleView() {
  const { departures, selectedAgency, createSale } = useAppState()

  const eligibleDepartures = React.useMemo(() => {
    return departures.filter((dep) => {
      if (dep.status === "parti" || dep.status === "arrive") return false
      if (selectedAgency !== "all" && dep.agencyId !== selectedAgency) {
        return false
      }
      return true
    })
  }, [departures, selectedAgency])

  const allOpenDepartures = React.useMemo(
    () =>
      departures.filter(
        (dep) => dep.status !== "parti" && dep.status !== "arrive"
      ),
    [departures]
  )

  const selectableDepartures =
    eligibleDepartures.length > 0 ? eligibleDepartures : allOpenDepartures

  const [departureId, setDepartureId] = React.useState<string>(() => {
    const firstWithSpace = selectableDepartures.find(
      (d) => d.capacity - d.passengersCount > 0
    )
    return firstWithSpace?.id ?? selectableDepartures[0]?.id ?? ""
  })
  const [passengers, setPassengers] = React.useState<PassengerDraft[]>([
    { id: "p-1", fullName: "", phone: "" },
  ])
  const [currency, setCurrency] = React.useState<Currency>("CDF")
  const [paymentMethod, setPaymentMethod] =
    React.useState<PaymentMethod>("Espèces")
  const [externalRef, setExternalRef] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [createdSale, setCreatedSale] = React.useState<SaleRecord | null>(null)

  const selectedDeparture = React.useMemo(
    () => departures.find((d) => d.id === departureId) ?? null,
    [departures, departureId]
  )

  const remainingCapacity = selectedDeparture
    ? Math.max(0, selectedDeparture.capacity - selectedDeparture.passengersCount)
    : 0

  const unitFare = selectedDeparture
    ? currency === "CDF"
      ? selectedDeparture.fareCdf
      : selectedDeparture.fareUsd
    : 0

  const totalAmount = unitFare * passengers.length

  const handleAddPassenger = () => {
    if (remainingCapacity > 0 && passengers.length >= remainingCapacity) {
      setError(
        `Capacité restante insuffisante : seulement ${remainingCapacity} place(s) disponible(s) sur ce départ.`
      )
      return
    }
    setError(null)
    setPassengers((prev) => [
      ...prev,
      { id: `p-${Date.now()}`, fullName: "", phone: "" },
    ])
  }

  const handleRemovePassenger = (id: string) => {
    setError(null)
    setPassengers((prev) =>
      prev.length > 1 ? prev.filter((p) => p.id !== id) : prev
    )
  }

  const handlePassengerChange = (
    id: string,
    field: "fullName" | "phone",
    value: string
  ) => {
    setError(null)
    setPassengers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [field]: value } : p))
    )
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!selectedDeparture) {
      setError("Veuillez sélectionner un départ ouvert à la vente.")
      return
    }
    if (remainingCapacity <= 0) {
      setError(
        "Ce départ a atteint sa capacité maximale. Sélectionnez un autre départ."
      )
      return
    }
    if (passengers.length > remainingCapacity) {
      setError(
        `Le nombre de passagers (${passengers.length}) dépasse la capacité restante (${remainingCapacity}).`
      )
      return
    }
    const missingName = passengers.some((p) => p.fullName.trim().length < 2)
    if (missingName) {
      setError(
        "Veuillez renseigner le nom complet de chaque passager (1 billet par voyageur)."
      )
      return
    }
    if (paymentMethod === "Mobile Money" && externalRef.trim().length === 0) {
      setError(
        "Veuillez saisir la référence de transaction Mobile Money (déclarée par l'agent)."
      )
      return
    }

    const sale = createSale({
      departureId: selectedDeparture.id,
      passengers: passengers.map((p) => ({
        fullName: p.fullName,
        phone: p.phone,
      })),
      currency,
      paymentMethod,
      externalRef: paymentMethod === "Mobile Money" ? externalRef : undefined,
    })

    if (!sale) {
      setError("Impossible d'enregistrer la vente. Veuillez réessayer.")
      return
    }

    setError(null)
    setCreatedSale(sale)
  }

  if (createdSale) {
    return (
      <div className="flex w-full max-w-3xl flex-col gap-5 p-4 sm:p-6">
        <Card className="gap-0 overflow-hidden rounded-xl border border-brand-green/35 bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
          <CardHeader className="border-b border-border bg-brand-green/8 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-green/15 text-brand-green">
                <CheckCircle2 className="size-5" />
              </div>
              <div>
                <CardTitle className="font-heading text-base font-bold text-brand-navy">
                  Vente enregistrée avec succès
                </CardTitle>
                <p className="font-mono text-xs text-muted-foreground tabular-nums">
                  {createdSale.reference} · {createdSale.dateLabel}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 p-5 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">Trajet</p>
                <p className="mt-0.5 font-heading text-sm font-bold text-brand-navy">
                  {createdSale.origin} → {createdSale.destination}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  Départ {createdSale.scheduledTime}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">
                  Montant encaissé
                </p>
                <p className="mt-0.5 font-heading text-sm font-bold text-brand-navy tabular-nums">
                  {formatMoney(createdSale.amount, createdSale.currency)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {createdSale.paymentMethod}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">
                  Billets générés
                </p>
                <p className="mt-0.5 font-heading text-sm font-bold text-brand-navy tabular-nums">
                  {createdSale.tickets.length} billet
                  {createdSale.tickets.length > 1 ? "s" : ""} individuel
                  {createdSale.tickets.length > 1 ? "s" : ""}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Ordre chronologique
                </p>
              </div>
            </div>

            <div className="divide-y divide-border rounded-xl border border-border">
              {createdSale.tickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      Ordre N° {ticket.orderNumber} · {ticket.passengerName}
                    </p>
                    <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {ticket.reference}
                      {ticket.phone ? ` · ${ticket.phone}` : ""}
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className="h-5 rounded-md bg-brand-navy/8 px-2 text-[10px] font-semibold text-brand-navy"
                  >
                    Sans siège attribué
                  </Badge>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                asChild
                className="h-9 rounded-xl bg-brand-orange px-4 text-xs font-semibold text-white hover:bg-brand-orange/90"
              >
                <Link href={`/sales/${createdSale.id}`}>
                  <Printer className="size-4" />
                  Voir et imprimer les billets
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-9 rounded-xl px-4 text-xs font-medium"
              >
                <Link href="/sales">Retour à la liste des ventes</Link>
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setCreatedSale(null)
                  setPassengers([{ id: `p-${Date.now()}`, fullName: "", phone: "" }])
                  setExternalRef("")
                }}
                className="h-9 rounded-xl px-3 text-xs text-muted-foreground hover:text-foreground"
              >
                Enregistrer une autre vente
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
          href="/sales"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-brand-navy"
        >
          <ArrowLeft className="size-3.5" />
          Retour aux ventes
        </Link>
        <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
          Nouvelle vente
        </h1>
        <p className="text-xs text-muted-foreground">
          Chaque passager reçoit un billet individuel avec son numéro
          d&apos;ordre d&apos;enregistrement. Aucune attribution de siège en V1.0.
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
                <Bus className="size-4 text-brand-orange" />
                1. Sélection du départ
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 p-5">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="sale-departure"
                  className="text-xs font-medium text-foreground"
                >
                  Départ disponible
                </label>
                <Select
                  value={departureId}
                  onValueChange={(value) => {
                    setDepartureId(value)
                    setError(null)
                  }}
                >
                  <SelectTrigger
                    id="sale-departure"
                    className="h-10 w-full rounded-lg border-border bg-background text-xs"
                  >
                    <SelectValue placeholder="Choisir un départ" />
                  </SelectTrigger>
                  <SelectContent>
                    {selectableDepartures.map((dep) => {
                      const left = Math.max(
                        0,
                        dep.capacity - dep.passengersCount
                      )
                      return (
                        <SelectItem key={dep.id} value={dep.id}>
                          {dep.origin} → {dep.destination} · {dep.scheduledTime}{" "}
                          ({left} place{left > 1 ? "s" : ""} restante
                          {left > 1 ? "s" : ""})
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>

              {selectedDeparture && (
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/30 p-3.5 text-xs sm:grid-cols-4">
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Référence
                    </p>
                    <p className="mt-0.5 font-mono font-medium text-brand-navy tabular-nums">
                      {selectedDeparture.reference}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Statut
                    </p>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {DEPARTURE_STATUS_LABELS[selectedDeparture.status]}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Capacité restante
                    </p>
                    <p className="mt-0.5 font-semibold text-brand-navy tabular-nums">
                      {remainingCapacity} / {selectedDeparture.capacity}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      Tarifs unitaires
                    </p>
                    <p className="mt-0.5 font-medium text-foreground tabular-nums">
                      {formatMoney(selectedDeparture.fareCdf, "CDF")} /{" "}
                      {formatMoney(selectedDeparture.fareUsd, "USD")}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
              <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
                <Users className="size-4 text-brand-orange" />
                2. Passagers ({passengers.length})
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleAddPassenger}
                className="h-8 rounded-lg text-xs font-medium"
              >
                <Plus className="size-3.5" />
                Ajouter un passager
              </Button>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 p-5">
              {passengers.map((passenger, index) => (
                <div
                  key={passenger.id}
                  className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/20 p-3.5 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-6">
                    <label
                      htmlFor={`passenger-name-${passenger.id}`}
                      className="mb-1 block text-xs font-medium text-foreground"
                    >
                      Passager {index + 1} — Nom complet *
                    </label>
                    <Input
                      id={`passenger-name-${passenger.id}`}
                      value={passenger.fullName}
                      onChange={(e) =>
                        handlePassengerChange(
                          passenger.id,
                          "fullName",
                          e.target.value
                        )
                      }
                      placeholder="Ex. Jean-Marc Kabongo"
                      className="h-9 rounded-lg border-border bg-card text-xs"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label
                      htmlFor={`passenger-phone-${passenger.id}`}
                      className="mb-1 block text-xs font-medium text-foreground"
                    >
                      Téléphone (facultatif)
                    </label>
                    <Input
                      id={`passenger-phone-${passenger.id}`}
                      value={passenger.phone}
                      onChange={(e) =>
                        handlePassengerChange(
                          passenger.id,
                          "phone",
                          e.target.value
                        )
                      }
                      placeholder="+243 99 000 0000"
                      className="h-9 rounded-lg border-border bg-card text-xs"
                    />
                  </div>
                  <div className="flex justify-end sm:col-span-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleRemovePassenger(passenger.id)}
                      disabled={passengers.length <= 1}
                      aria-label={`Retirer le passager ${index + 1}`}
                      className="size-9 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-muted-foreground">
                Les numéros d&apos;ordre d&apos;embarquement sont attribués
                automatiquement dans l&apos;ordre d&apos;enregistrement.
              </p>
            </CardContent>
          </Card>

          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="font-heading text-sm font-bold text-brand-navy">
                3. Paiement
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-foreground">
                  Devise d&apos;encaissement
                </label>
                <Select
                  value={currency}
                  onValueChange={(value) => setCurrency(value as Currency)}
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
                <label className="text-xs font-medium text-foreground">
                  Mode de paiement
                </label>
                <Select
                  value={paymentMethod}
                  onValueChange={(value) =>
                    setPaymentMethod(value as PaymentMethod)
                  }
                >
                  <SelectTrigger className="h-9 w-full rounded-lg border-border bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Espèces">Espèces</SelectItem>
                    <SelectItem value="Mobile Money">Mobile Money</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {paymentMethod === "Mobile Money" && (
                <div className="flex flex-col gap-1.5 sm:col-span-2">
                  <label
                    htmlFor="mobile-money-ref"
                    className="text-xs font-medium text-foreground"
                  >
                    Référence Mobile Money déclarée *
                  </label>
                  <Input
                    id="mobile-money-ref"
                    value={externalRef}
                    onChange={(e) => {
                      setExternalRef(e.target.value)
                      setError(null)
                    }}
                    placeholder="Ex. MM-20261221-9045"
                    className="h-9 rounded-lg border-border bg-background text-xs"
                  />
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-1">
          <Card className="sticky top-20 gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="font-heading text-sm font-bold text-brand-navy">
                Récapitulatif
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 p-5 text-xs">
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Trajet</span>
                  <span className="font-semibold text-brand-navy">
                    {selectedDeparture
                      ? `${selectedDeparture.origin} → ${selectedDeparture.destination}`
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Heure prévue</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {selectedDeparture?.scheduledTime ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Billets à émettre</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {passengers.length}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Tarif unitaire</span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatMoney(unitFare, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Paiement</span>
                  <span className="font-medium text-foreground">
                    {paymentMethod}
                  </span>
                </div>
              </div>

              <Separator />

              <div className="flex items-baseline justify-between gap-2">
                <span className="font-heading text-sm font-bold text-brand-navy">
                  Total à encaisser
                </span>
                <span className="font-heading text-xl font-bold text-brand-navy tabular-nums">
                  {formatMoney(totalAmount, currency)}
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
                Enregistrer la vente (démo)
              </Button>
              <Button
                type="button"
                variant="outline"
                asChild
                className="h-9 w-full rounded-xl text-xs"
              >
                <Link href="/sales">Annuler</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  )
}
