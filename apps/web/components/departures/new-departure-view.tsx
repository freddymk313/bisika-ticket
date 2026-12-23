"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertCircle,
  ArrowLeft,
  Bus,
  CheckCircle2,
  MapPin,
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
import { AGENCIES, formatMoney, type AgencyId } from "@/lib/mock/dashboard"
import type { Departure } from "@/lib/mock/departures"

export function NewDepartureView() {
  const { selectedAgency, routes, vehicles, addDeparture } = useAppState()

  const defaultAgency: Exclude<AgencyId, "all"> =
    selectedAgency === "all" ? "lsh" : selectedAgency

  const initialRoute = routes[0]
  const initialVehicle =
    vehicles.find((v) => v.agencyId === defaultAgency) ?? vehicles[0]

  const [agencyId, setAgencyId] =
    React.useState<Exclude<AgencyId, "all">>(defaultAgency)
  const [selectedRouteId, setSelectedRouteId] = React.useState(
    initialRoute?.id ?? ""
  )
  const [origin, setOrigin] = React.useState(
    initialRoute?.origin ?? "Lubumbashi"
  )
  const [destination, setDestination] = React.useState(
    initialRoute?.destination ?? "Kolwezi"
  )
  const [scheduledTime, setScheduledTime] = React.useState("18:00")
  const [selectedVehicleId, setSelectedVehicleId] = React.useState(
    initialVehicle?.id ?? ""
  )
  const [capacity, setCapacity] = React.useState(
    String(initialVehicle?.capacity ?? 50)
  )
  const [fareCdf, setFareCdf] = React.useState(
    String(initialRoute?.fareCdf ?? 45000)
  )
  const [fareUsd, setFareUsd] = React.useState(
    String(initialRoute?.fareUsd ?? 18)
  )
  const [error, setError] = React.useState<string | null>(null)
  const [createdDeparture, setCreatedDeparture] =
    React.useState<Departure | null>(null)

  const selectedVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) ?? null

  const handleRouteChange = (routeId: string) => {
    setSelectedRouteId(routeId)
    const found = routes.find((r) => r.id === routeId)
    if (found) {
      setOrigin(found.origin)
      setDestination(found.destination)
      setFareCdf(String(found.fareCdf))
      setFareUsd(String(found.fareUsd))
    }
    setError(null)
  }

  const handleVehicleChange = (vehicleId: string) => {
    setSelectedVehicleId(vehicleId)
    const found = vehicles.find((v) => v.id === vehicleId)
    if (found) {
      setCapacity(String(found.capacity))
    }
    setError(null)
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!origin.trim() || !destination.trim()) {
      setError("Veuillez renseigner l'origine et la destination du trajet.")
      return
    }
    if (!selectedVehicle) {
      setError("Veuillez sélectionner un véhicule de la flotte.")
      return
    }
    const parsedCapacity = Number(capacity)
    const parsedCdf = Number(fareCdf)
    const parsedUsd = Number(fareUsd)
    if (!Number.isFinite(parsedCapacity) || parsedCapacity < 1) {
      setError("La capacité du bus doit être d'au moins 1 passager.")
      return
    }
    if (!Number.isFinite(parsedCdf) || parsedCdf <= 0) {
      setError("Veuillez saisir un tarif CDF valide.")
      return
    }
    if (!Number.isFinite(parsedUsd) || parsedUsd <= 0) {
      setError("Veuillez saisir un tarif USD valide.")
      return
    }

    const dep = addDeparture({
      agencyId,
      origin: origin.trim(),
      destination: destination.trim(),
      scheduledTime,
      vehicleCode: selectedVehicle.code,
      plateNumber: selectedVehicle.plateNumber,
      driverName: selectedVehicle.driverName,
      capacity: Math.round(parsedCapacity),
      fareCdf: Math.round(parsedCdf),
      fareUsd: Math.round(parsedUsd),
    })

    setError(null)
    setCreatedDeparture(dep)
  }

  if (createdDeparture) {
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
                  Nouveau départ programmé
                </CardTitle>
                <p className="font-mono text-xs text-muted-foreground tabular-nums">
                  {createdDeparture.reference}
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 p-5 text-xs">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">Trajet</p>
                <p className="mt-0.5 font-heading text-sm font-bold text-brand-navy">
                  {createdDeparture.origin} → {createdDeparture.destination}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">Heure prévue</p>
                <p className="mt-0.5 font-heading text-sm font-bold text-brand-navy tabular-nums">
                  {createdDeparture.scheduledTime}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-muted/30 p-3">
                <p className="text-[11px] text-muted-foreground">Capacité</p>
                <p className="mt-0.5 font-heading text-sm font-bold text-brand-navy tabular-nums">
                  {createdDeparture.capacity} passagers
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                asChild
                className="h-9 rounded-xl bg-brand-orange px-4 text-xs font-semibold text-white hover:bg-brand-orange/90"
              >
                <Link href={`/departures/${createdDeparture.id}`}>
                  Ouvrir la fiche du départ
                </Link>
              </Button>
              <Button
                variant="outline"
                asChild
                className="h-9 rounded-xl px-4 text-xs font-medium"
              >
                <Link href="/departures">Retour aux départs</Link>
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
          href="/departures"
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-brand-navy"
        >
          <ArrowLeft className="size-3.5" />
          Retour aux départs
        </Link>
        <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
          Nouveau départ
        </h1>
        <p className="text-xs text-muted-foreground">
          Programmez une nouvelle rotation avec ses tarifs CDF et USD séparés.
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
                <MapPin className="size-4 text-brand-orange" />
                Itinéraire et horaire
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-medium text-foreground">
                  Agence de départ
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
                  Itinéraire de référence
                </label>
                <Select
                  value={selectedRouteId}
                  onValueChange={handleRouteChange}
                >
                  <SelectTrigger className="h-9 w-full rounded-lg border-border bg-background text-xs">
                    <SelectValue placeholder="Choisir un itinéraire" />
                  </SelectTrigger>
                  <SelectContent>
                    {routes.map((route) => (
                      <SelectItem key={route.id} value={route.id}>
                        {route.origin} → {route.destination}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dep-origin"
                  className="text-xs font-medium text-foreground"
                >
                  Origine *
                </label>
                <Input
                  id="dep-origin"
                  value={origin}
                  onChange={(e) => setOrigin(e.target.value)}
                  className="h-9 rounded-lg border-border bg-background text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dep-destination"
                  className="text-xs font-medium text-foreground"
                >
                  Destination *
                </label>
                <Input
                  id="dep-destination"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="h-9 rounded-lg border-border bg-background text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dep-time"
                  className="text-xs font-medium text-foreground"
                >
                  Heure prévue *
                </label>
                <Input
                  id="dep-time"
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="h-9 rounded-lg border-border bg-background text-xs tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dep-capacity"
                  className="text-xs font-medium text-foreground"
                >
                  Capacité (passagers) *
                </label>
                <Input
                  id="dep-capacity"
                  type="number"
                  min={1}
                  max={120}
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className="h-9 rounded-lg border-border bg-background text-xs tabular-nums"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
            <CardHeader className="border-b border-border px-5 py-4">
              <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
                <Bus className="size-4 text-brand-navy" />
                Véhicule et tarification
              </CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <label className="text-xs font-medium text-foreground">
                  Véhicule et chauffeur *
                </label>
                <Select
                  value={selectedVehicleId}
                  onValueChange={handleVehicleChange}
                >
                  <SelectTrigger className="h-9 w-full rounded-lg border-border bg-background text-xs">
                    <SelectValue placeholder="Sélectionner un véhicule" />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicles.map((vehicle) => (
                      <SelectItem key={vehicle.id} value={vehicle.id}>
                        {vehicle.code} · {vehicle.plateNumber} —{" "}
                        {vehicle.driverName} ({vehicle.capacity} places)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dep-fare-cdf"
                  className="text-xs font-medium text-foreground"
                >
                  Tarif passager CDF *
                </label>
                <Input
                  id="dep-fare-cdf"
                  type="number"
                  min={1}
                  value={fareCdf}
                  onChange={(e) => setFareCdf(e.target.value)}
                  className="h-9 rounded-lg border-border bg-background text-xs tabular-nums"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dep-fare-usd"
                  className="text-xs font-medium text-foreground"
                >
                  Tarif passager USD *
                </label>
                <Input
                  id="dep-fare-usd"
                  type="number"
                  min={1}
                  value={fareUsd}
                  onChange={(e) => setFareUsd(e.target.value)}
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
                Résumé du départ
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3.5 p-5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Trajet</span>
                <span className="font-semibold text-brand-navy">
                  {origin || "—"} → {destination || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Heure prévue</span>
                <span className="font-medium tabular-nums">
                  {scheduledTime || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Véhicule</span>
                <span className="font-medium">
                  {selectedVehicle?.code ?? "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Capacité</span>
                <span className="font-medium tabular-nums">
                  {capacity || "0"} passagers
                </span>
              </div>
              <Separator />
              <div className="flex justify-between gap-2 tabular-nums">
                <span className="text-muted-foreground">Tarif CDF</span>
                <span className="font-semibold text-brand-navy">
                  {Number(fareCdf) > 0
                    ? formatMoney(Number(fareCdf), "CDF")
                    : "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2 tabular-nums">
                <span className="text-muted-foreground">Tarif USD</span>
                <span className="font-semibold text-brand-navy">
                  {Number(fareUsd) > 0
                    ? formatMoney(Number(fareUsd), "USD")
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
                Programmer le départ (démo)
              </Button>
              <Button
                type="button"
                variant="outline"
                asChild
                className="h-9 w-full rounded-xl text-xs"
              >
                <Link href="/departures">Annuler</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  )
}
