"use client"

import * as React from "react"
import Image from "next/image"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import {
  AlertCircle,
  Building2,
  Bus,
  CheckCircle2,
  Edit3,
  KeyRound,
  MapPin,
  Plus,
  Route,
  Smartphone,
  User,
} from "lucide-react"
import { TerminalStatus } from "@/components/dashboard/terminal-status"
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useAppState } from "@/components/providers/app-state-provider"
import { AGENCIES, formatMoney, type AgencyId } from "@/lib/mock/dashboard"
import type {
  AgencyDetail,
  CompanyProfile,
  RouteItem,
  VehicleItem,
} from "@/lib/mock/settings"
import { TERMINALS, type TerminalStatusItem } from "@/lib/mock/terminals"
import { cn } from "@/lib/utils"

const VALID_TABS = new Set([
  "compagnie",
  "agences",
  "itineraires",
  "vehicules",
  "terminaux",
  "profil",
])

export function SettingsView() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const requestedTab = searchParams.get("tab") ?? "compagnie"
  const activeTab = VALID_TABS.has(requestedTab) ? requestedTab : "compagnie"

  const [notice, setNotice] = React.useState<string | null>(null)

  const handleTabChange = (value: string) => {
    setNotice(null)
    const params = new URLSearchParams(searchParams.toString())
    params.set("tab", value)
    router.replace(`${pathname}?${params.toString()}`, { scroll: false })
  }

  const showNotice = (msg: string) => {
    setNotice(msg)
  }

  return (
    <div className="flex w-full flex-col gap-5 p-4 sm:p-6">
      <div>
        <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
          Paramètres
        </h1>
        <p className="text-xs text-muted-foreground">
          Configuration de la compagnie, des agences, des itinéraires, de la
          flotte, des terminaux et de votre profil.
        </p>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-brand-green/30 bg-brand-green/10 px-4 py-3 text-xs text-foreground">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-brand-green" />
            <p>{notice}</p>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Fermer
          </button>
        </div>
      )}

      <Tabs
        value={activeTab}
        onValueChange={handleTabChange}
        className="flex flex-col gap-4"
      >
        <div className="overflow-x-auto pb-1">
          <TabsList className="h-auto w-fit justify-start gap-1 rounded-xl border border-border bg-card p-1">
            <TabsTrigger
              value="compagnie"
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium data-[state=active]:bg-brand-navy data-[state=active]:text-white"
            >
              <Building2 className="size-3.5" />
              Compagnie
            </TabsTrigger>
            <TabsTrigger
              value="agences"
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium data-[state=active]:bg-brand-navy data-[state=active]:text-white"
            >
              <MapPin className="size-3.5" />
              Agences
            </TabsTrigger>
            <TabsTrigger
              value="itineraires"
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium data-[state=active]:bg-brand-navy data-[state=active]:text-white"
            >
              <Route className="size-3.5" />
              Itinéraires & tarifs
            </TabsTrigger>
            <TabsTrigger
              value="vehicules"
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium data-[state=active]:bg-brand-navy data-[state=active]:text-white"
            >
              <Bus className="size-3.5" />
              Véhicules & chauffeurs
            </TabsTrigger>
            <TabsTrigger
              value="terminaux"
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium data-[state=active]:bg-brand-navy data-[state=active]:text-white"
            >
              <Smartphone className="size-3.5" />
              Terminaux & imprimantes
            </TabsTrigger>
            <TabsTrigger
              value="profil"
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium data-[state=active]:bg-brand-navy data-[state=active]:text-white"
            >
              <User className="size-3.5" />
              Profil utilisateur
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="compagnie" className="mt-0">
          <CompanyProfileTab onSaved={showNotice} />
        </TabsContent>
        <TabsContent value="agences" className="mt-0">
          <AgenciesTab onSaved={showNotice} />
        </TabsContent>
        <TabsContent value="itineraires" className="mt-0">
          <RoutesTab onSaved={showNotice} />
        </TabsContent>
        <TabsContent value="vehicules" className="mt-0">
          <VehiclesTab onSaved={showNotice} />
        </TabsContent>
        <TabsContent value="terminaux" className="mt-0">
          <TerminalsTab />
        </TabsContent>
        <TabsContent value="profil" className="mt-0">
          <UserProfileTab onSaved={showNotice} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function CompanyProfileTab({ onSaved }: { onSaved: (msg: string) => void }) {
  const { companyProfile, updateCompanyProfile } = useAppState()
  const [form, setForm] = React.useState<CompanyProfile>(companyProfile)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    updateCompanyProfile(form)
    onSaved("Profil de la compagnie enregistré (démonstration).")
  }

  return (
    <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
      <CardHeader className="border-b border-border px-5 py-4">
        <CardTitle className="font-heading text-sm font-bold text-brand-navy">
          Identité de la compagnie
        </CardTitle>
      </CardHeader>
      <CardContent className="p-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-muted/25 p-4">
            <div className="flex h-16 items-center rounded-lg border border-border bg-white px-4">
              <Image
                src="/images/bisika-logo-light.png"
                alt="Bisika Ticket"
                width={150}
                height={54}
                unoptimized
                className="h-10 w-auto object-contain"
              />
            </div>
            <div className="text-xs">
              <p className="font-semibold text-brand-navy">{form.name}</p>
              <p className="text-muted-foreground">{form.tagline}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Identité officielle affichée sur le tableau de bord et les reçus
                thermiques.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-foreground">
                Nom commercial
              </label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-foreground">
                Slogan
              </label>
              <Input
                value={form.tagline}
                onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <label className="text-xs font-medium text-foreground">
                Adresse du siège
              </label>
              <Input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-foreground">
                Ville / Pays
              </label>
              <Input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-foreground">
                Numéro RCCM
              </label>
              <Input
                value={form.rccm}
                onChange={(e) => setForm({ ...form, rccm: e.target.value })}
                className="h-9 rounded-lg border-border bg-background font-mono text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-foreground">
                Téléphone
              </label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-foreground">
                Adresse e-mail
              </label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              className="h-9 rounded-xl bg-brand-orange px-4 text-xs font-semibold text-white hover:bg-brand-orange/90"
            >
              Enregistrer les modifications
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

function AgenciesTab({ onSaved }: { onSaved: (msg: string) => void }) {
  const { agencies, saveAgency } = useAppState()
  const [editing, setEditing] = React.useState<AgencyDetail | null>(null)

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing || !editing.name.trim()) return
    saveAgency(editing)
    onSaved(`Agence « ${editing.name} » mise à jour (démonstration).`)
    setEditing(null)
  }

  return (
    <>
      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
          <CardTitle className="font-heading text-sm font-bold text-brand-navy">
            Agences du réseau ({agencies.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                <TableHead className="h-10 pl-5 text-xs font-semibold text-muted-foreground">
                  Code
                </TableHead>
                <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                  Agence
                </TableHead>
                <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground md:table-cell">
                  Adresse
                </TableHead>
                <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground sm:table-cell">
                  Téléphone
                </TableHead>
                <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                  Statut
                </TableHead>
                <TableHead className="h-10 pr-5 text-right text-xs font-semibold text-muted-foreground">
                  Action
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {agencies.map((agency) => (
                <TableRow
                  key={agency.id}
                  className="border-b border-border/70 hover:bg-muted/30"
                >
                  <TableCell className="py-3 pl-5 font-mono text-xs font-semibold text-brand-navy">
                    {agency.code}
                  </TableCell>
                  <TableCell className="py-3 text-xs font-medium text-foreground">
                    {agency.name}
                  </TableCell>
                  <TableCell className="hidden py-3 text-xs text-muted-foreground md:table-cell">
                    {agency.address}
                  </TableCell>
                  <TableCell className="hidden py-3 text-xs text-muted-foreground tabular-nums sm:table-cell">
                    {agency.phone}
                  </TableCell>
                  <TableCell className="py-3">
                    <Badge
                      variant="secondary"
                      className={cn(
                        "h-5 rounded-md px-2 text-[10px] font-semibold",
                        agency.status === "Active"
                          ? "bg-brand-green/15 text-emerald-700"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {agency.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="py-3 pr-5 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing({ ...agency })}
                      className="h-8 rounded-lg px-2.5 text-xs text-brand-navy"
                    >
                      <Edit3 className="size-3.5" />
                      Modifier
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Modifier l&apos;agence</DialogTitle>
            <DialogDescription>
              Mettez à jour les coordonnées et le statut opérationnel de
              l&apos;agence.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSave} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium">Nom de l&apos;agence</label>
                <Input
                  value={editing.name}
                  onChange={(e) =>
                    setEditing({ ...editing, name: e.target.value })
                  }
                  className="h-9 rounded-lg text-xs"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium">Adresse</label>
                <Input
                  value={editing.address}
                  onChange={(e) =>
                    setEditing({ ...editing, address: e.target.value })
                  }
                  className="h-9 rounded-lg text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Téléphone</label>
                  <Input
                    value={editing.phone}
                    onChange={(e) =>
                      setEditing({ ...editing, phone: e.target.value })
                    }
                    className="h-9 rounded-lg text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Statut</label>
                  <Select
                    value={editing.status}
                    onValueChange={(value) =>
                      setEditing({
                        ...editing,
                        status: value as "Active" | "Inactive",
                      })
                    }
                  >
                    <SelectTrigger className="h-9 rounded-lg text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(null)}
                  className="h-9 rounded-xl text-xs"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
                >
                  Enregistrer
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function RoutesTab({ onSaved }: { onSaved: (msg: string) => void }) {
  const { routes, saveRoute } = useAppState()
  const [editing, setEditing] = React.useState<RouteItem | null>(null)

  const handleNew = () => {
    setEditing({
      id: `rt-${Date.now()}`,
      origin: "Lubumbashi",
      destination: "",
      fareCdf: 25000,
      fareUsd: 10,
      status: "Actif",
    })
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing || !editing.origin.trim() || !editing.destination.trim()) return
    saveRoute({
      ...editing,
      origin: editing.origin.trim(),
      destination: editing.destination.trim(),
      fareCdf: Math.max(0, Math.round(editing.fareCdf)),
      fareUsd: Math.max(0, Math.round(editing.fareUsd)),
    })
    onSaved(
      `Itinéraire ${editing.origin} → ${editing.destination} enregistré (démonstration).`
    )
    setEditing(null)
  }

  return (
    <>
      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
          <CardTitle className="font-heading text-sm font-bold text-brand-navy">
            Itinéraires et tarifs de référence
          </CardTitle>
          <Button
            size="sm"
            onClick={handleNew}
            className="h-8 rounded-lg bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
          >
            <Plus className="size-3.5" />
            Ajouter un itinéraire
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                <TableHead className="h-10 pl-5 text-xs font-semibold text-muted-foreground">
                  Trajet
                </TableHead>
                <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                  Tarif CDF
                </TableHead>
                <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                  Tarif USD
                </TableHead>
                <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                  Statut
                </TableHead>
                <TableHead className="h-10 pr-5 text-right text-xs font-semibold text-muted-foreground">
                  Action
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {routes.map((route) => (
                <TableRow
                  key={route.id}
                  className="border-b border-border/70 hover:bg-muted/30"
                >
                  <TableCell className="py-3 pl-5 text-xs font-semibold text-brand-navy">
                    {route.origin} → {route.destination}
                  </TableCell>
                  <TableCell className="py-3 text-xs tabular-nums">
                    {formatMoney(route.fareCdf, "CDF")}
                  </TableCell>
                  <TableCell className="py-3 text-xs tabular-nums">
                    {formatMoney(route.fareUsd, "USD")}
                  </TableCell>
                  <TableCell className="py-3">
                    <Badge
                      variant="secondary"
                      className={cn(
                        "h-5 rounded-md px-2 text-[10px] font-semibold",
                        route.status === "Actif"
                          ? "bg-brand-green/15 text-emerald-700"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {route.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="py-3 pr-5 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing({ ...route })}
                      className="h-8 rounded-lg px-2.5 text-xs text-brand-navy"
                    >
                      <Edit3 className="size-3.5" />
                      Modifier
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Itinéraire et tarifs</DialogTitle>
            <DialogDescription>
              Définissez les montants de référence séparément en CDF et USD.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSave} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Origine</label>
                  <Input
                    value={editing.origin}
                    onChange={(e) =>
                      setEditing({ ...editing, origin: e.target.value })
                    }
                    className="h-9 rounded-lg text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Destination</label>
                  <Input
                    value={editing.destination}
                    onChange={(e) =>
                      setEditing({ ...editing, destination: e.target.value })
                    }
                    placeholder="Ex. Fungurume"
                    className="h-9 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Tarif CDF</label>
                  <Input
                    type="number"
                    min={0}
                    value={editing.fareCdf}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        fareCdf: Number(e.target.value),
                      })
                    }
                    className="h-9 rounded-lg text-xs tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Tarif USD</label>
                  <Input
                    type="number"
                    min={0}
                    value={editing.fareUsd}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        fareUsd: Number(e.target.value),
                      })
                    }
                    className="h-9 rounded-lg text-xs tabular-nums"
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium">Statut</label>
                <Select
                  value={editing.status}
                  onValueChange={(value) =>
                    setEditing({
                      ...editing,
                      status: value as "Actif" | "Inactif",
                    })
                  }
                >
                  <SelectTrigger className="h-9 rounded-lg text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Actif">Actif</SelectItem>
                    <SelectItem value="Inactif">Inactif</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(null)}
                  className="h-9 rounded-xl text-xs"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
                >
                  Enregistrer
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function VehiclesTab({ onSaved }: { onSaved: (msg: string) => void }) {
  const { vehicles, saveVehicle } = useAppState()
  const [editing, setEditing] = React.useState<VehicleItem | null>(null)

  const handleNew = () => {
    setEditing({
      id: `veh-${Date.now()}`,
      code: "",
      plateNumber: "",
      capacity: 50,
      driverName: "",
      agencyId: "lsh",
      status: "Disponible",
    })
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing || !editing.code.trim() || !editing.plateNumber.trim()) return
    saveVehicle({
      ...editing,
      code: editing.code.trim().toUpperCase(),
      plateNumber: editing.plateNumber.trim().toUpperCase(),
      capacity: Math.max(1, Math.round(editing.capacity)),
      driverName: editing.driverName.trim() || "Non assigné",
    })
    onSaved(`Véhicule ${editing.code.toUpperCase()} enregistré (démonstration).`)
    setEditing(null)
  }

  const statusBadge = (status: VehicleItem["status"]) => {
    if (status === "Disponible") return "bg-brand-green/15 text-emerald-700"
    if (status === "En service") return "bg-brand-navy/12 text-brand-navy"
    return "bg-brand-orange/15 text-amber-800"
  }

  return (
    <>
      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-border px-5 py-4">
          <CardTitle className="font-heading text-sm font-bold text-brand-navy">
            Flotte et chauffeurs ({vehicles.length})
          </CardTitle>
          <Button
            size="sm"
            onClick={handleNew}
            className="h-8 rounded-lg bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
          >
            <Plus className="size-3.5" />
            Ajouter un véhicule
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-b border-border bg-muted/40 hover:bg-muted/40">
                <TableHead className="h-10 pl-5 text-xs font-semibold text-muted-foreground">
                  Code
                </TableHead>
                <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                  Immatriculation
                </TableHead>
                <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground sm:table-cell">
                  Capacité
                </TableHead>
                <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                  Chauffeur
                </TableHead>
                <TableHead className="hidden h-10 text-xs font-semibold text-muted-foreground md:table-cell">
                  Agence
                </TableHead>
                <TableHead className="h-10 text-xs font-semibold text-muted-foreground">
                  Statut
                </TableHead>
                <TableHead className="h-10 pr-5 text-right text-xs font-semibold text-muted-foreground">
                  Action
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vehicles.map((vehicle) => {
                const agency = AGENCIES.find((a) => a.id === vehicle.agencyId)
                return (
                  <TableRow
                    key={vehicle.id}
                    className="border-b border-border/70 hover:bg-muted/30"
                  >
                    <TableCell className="py-3 pl-5 font-mono text-xs font-semibold text-brand-navy">
                      {vehicle.code}
                    </TableCell>
                    <TableCell className="py-3 font-mono text-xs tabular-nums">
                      {vehicle.plateNumber}
                    </TableCell>
                    <TableCell className="hidden py-3 text-xs tabular-nums sm:table-cell">
                      {vehicle.capacity} places
                    </TableCell>
                    <TableCell className="py-3 text-xs text-foreground">
                      {vehicle.driverName}
                    </TableCell>
                    <TableCell className="hidden py-3 text-xs text-muted-foreground md:table-cell">
                      {agency?.city ?? "—"}
                    </TableCell>
                    <TableCell className="py-3">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "h-5 rounded-md px-2 text-[10px] font-semibold",
                          statusBadge(vehicle.status)
                        )}
                      >
                        {vehicle.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="py-3 pr-5 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing({ ...vehicle })}
                        className="h-8 rounded-lg px-2.5 text-xs text-brand-navy"
                      >
                        <Edit3 className="size-3.5" />
                        Modifier
                      </Button>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Véhicule et chauffeur</DialogTitle>
            <DialogDescription>
              Renseignez les informations d&apos;identification et de capacité.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSave} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Code bus</label>
                  <Input
                    value={editing.code}
                    onChange={(e) =>
                      setEditing({ ...editing, code: e.target.value })
                    }
                    placeholder="Ex. BUS-14"
                    className="h-9 rounded-lg text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Immatriculation</label>
                  <Input
                    value={editing.plateNumber}
                    onChange={(e) =>
                      setEditing({ ...editing, plateNumber: e.target.value })
                    }
                    placeholder="Ex. CD-8840-LS"
                    className="h-9 rounded-lg text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Capacité</label>
                  <Input
                    type="number"
                    min={1}
                    max={120}
                    value={editing.capacity}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        capacity: Number(e.target.value),
                      })
                    }
                    className="h-9 rounded-lg text-xs tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-medium">Agence</label>
                  <Select
                    value={editing.agencyId}
                    onValueChange={(value) =>
                      setEditing({
                        ...editing,
                        agencyId: value as Exclude<AgencyId, "all">,
                      })
                    }
                  >
                    <SelectTrigger className="h-9 rounded-lg text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AGENCIES.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.city}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium">Chauffeur assigné</label>
                <Input
                  value={editing.driverName}
                  onChange={(e) =>
                    setEditing({ ...editing, driverName: e.target.value })
                  }
                  placeholder="Nom complet"
                  className="h-9 rounded-lg text-xs"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-medium">Statut</label>
                <Select
                  value={editing.status}
                  onValueChange={(value) =>
                    setEditing({
                      ...editing,
                      status: value as VehicleItem["status"],
                    })
                  }
                >
                  <SelectTrigger className="h-9 rounded-lg text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Disponible">Disponible</SelectItem>
                    <SelectItem value="En service">En service</SelectItem>
                    <SelectItem value="Maintenance">Maintenance</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(null)}
                  className="h-9 rounded-xl text-xs"
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  className="h-9 rounded-xl bg-brand-orange text-xs font-semibold text-white hover:bg-brand-orange/90"
                >
                  Enregistrer
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function TerminalsTab() {
  const [selected, setSelected] = React.useState<TerminalStatusItem | null>(
    null
  )

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <TerminalStatus terminals={TERMINALS} />

      <Card className="gap-0 overflow-hidden rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
        <CardHeader className="border-b border-border px-5 py-4">
          <CardTitle className="font-heading text-sm font-bold text-brand-navy">
            Versions et imprimantes Bluetooth 58 mm
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border p-0">
          {TERMINALS.map((term) => (
            <button
              key={term.id}
              type="button"
              onClick={() => setSelected(term)}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-3.5 text-left text-xs transition-colors hover:bg-muted/35"
            >
              <div>
                <p className="font-semibold text-brand-navy">{term.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  {term.agencyName} · {term.appVersion}
                </p>
              </div>
              <Badge
                variant="secondary"
                className={cn(
                  "h-5 rounded-md px-2 text-[10px] font-semibold",
                  term.printerStatus === "Connectée"
                    ? "bg-brand-green/15 text-emerald-700"
                    : "bg-brand-orange/15 text-amber-800"
                )}
              >
                {term.printerStatus}
              </Badge>
            </button>
          ))}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{selected?.name}</DialogTitle>
            <DialogDescription>
              Fiche technique en lecture seule (aucune synchronisation réelle en
              mode démonstration).
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="flex flex-col gap-2 rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Code terminal</span>
                <span className="font-mono font-semibold">{selected.code}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Agence</span>
                <span>{selected.agencyName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Application</span>
                <span>{selected.appVersion}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Imprimante</span>
                <span>{selected.printerStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Dernière synchro</span>
                <span className="tabular-nums">{selected.lastSyncAt}</span>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setSelected(null)}
              className="h-9 rounded-xl text-xs"
            >
              Fermer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function UserProfileTab({ onSaved }: { onSaved: (msg: string) => void }) {
  const { userProfile, updateUserProfile } = useAppState()
  const [profile, setProfile] = React.useState(userProfile)
  const [currentPwd, setCurrentPwd] = React.useState("")
  const [newPwd, setNewPwd] = React.useState("")
  const [confirmPwd, setConfirmPwd] = React.useState("")
  const [pwdError, setPwdError] = React.useState<string | null>(null)

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!profile.name.trim() || !profile.email.trim()) return
    updateUserProfile(profile)
    onSaved("Profil utilisateur mis à jour (démonstration).")
  }

  const handlePasswordSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!currentPwd || !newPwd || !confirmPwd) {
      setPwdError("Veuillez remplir tous les champs du mot de passe.")
      return
    }
    if (newPwd.length < 8) {
      setPwdError("Le nouveau mot de passe doit contenir au moins 8 caractères.")
      return
    }
    if (newPwd !== confirmPwd) {
      setPwdError("La confirmation du mot de passe ne correspond pas.")
      return
    }
    setPwdError(null)
    setCurrentPwd("")
    setNewPwd("")
    setConfirmPwd("")
    onSaved("Mot de passe mis à jour avec succès (démonstration).")
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
        <CardHeader className="border-b border-border px-5 py-4">
          <CardTitle className="font-heading text-sm font-bold text-brand-navy">
            Informations personnelles
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5">
          <form onSubmit={handleProfileSave} className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">Nom complet</label>
              <Input
                value={profile.name}
                onChange={(e) =>
                  setProfile({ ...profile, name: e.target.value })
                }
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">Rôle</label>
              <Input
                value={profile.role}
                disabled
                className="h-9 rounded-lg border-border bg-muted/50 text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">Adresse e-mail</label>
              <Input
                type="email"
                value={profile.email}
                onChange={(e) =>
                  setProfile({ ...profile, email: e.target.value })
                }
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">Téléphone</label>
              <Input
                value={profile.phone}
                onChange={(e) =>
                  setProfile({ ...profile, phone: e.target.value })
                }
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="pt-1">
              <Button
                type="submit"
                className="h-9 rounded-xl bg-brand-orange px-4 text-xs font-semibold text-white hover:bg-brand-orange/90"
              >
                Enregistrer le profil
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="gap-0 rounded-xl border border-border bg-card py-0 shadow-[0_1px_2px_rgba(11,45,91,0.04)] ring-0">
        <CardHeader className="border-b border-border px-5 py-4">
          <CardTitle className="flex items-center gap-2 font-heading text-sm font-bold text-brand-navy">
            <KeyRound className="size-4 text-brand-orange" />
            Sécurité du compte
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5">
          <form onSubmit={handlePasswordSave} className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">Mot de passe actuel</label>
              <Input
                type="password"
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">
                Nouveau mot de passe (min. 8 caractères)
              </label>
              <Input
                type="password"
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium">
                Confirmer le nouveau mot de passe
              </label>
              <Input
                type="password"
                value={confirmPwd}
                onChange={(e) => setConfirmPwd(e.target.value)}
                className="h-9 rounded-lg border-border bg-background text-xs"
              />
            </div>
            {pwdError && (
              <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/8 p-3 text-xs text-destructive">
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <p>{pwdError}</p>
              </div>
            )}
            <div className="pt-1">
              <Button
                type="submit"
                variant="outline"
                className="h-9 rounded-xl px-4 text-xs font-semibold text-brand-navy"
              >
                Mettre à jour le mot de passe
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
