"use client"

import * as React from "react"
import {
  Bell,
  ChevronRight,
  CloudCheck,
  CloudOff,
  LogOut,
  MapPin,
  Search,
  Settings,
  User,
  X,
} from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import {
  AGENCIES,
  CURRENT_USER,
  LAST_SYNC_LABEL,
  type AgencyId,
  type OperationalAlert,
} from "@/lib/mock/dashboard"
import type { NavSectionId } from "./app-sidebar"
import { cn } from "@/lib/utils"

interface AppHeaderProps {
  pageTitle: string
  selectedAgency: AgencyId
  onSelectAgency: (agency: AgencyId) => void
  searchQuery: string
  onSearchChange: (value: string) => void
  alerts: OperationalAlert[]
  onAlertClick: (alert: OperationalAlert) => void
  onSelectNav: (nav: NavSectionId) => void
  hasOfflineTerminal: boolean
  lastSyncTime: string
}

export function AppHeader({
  pageTitle,
  selectedAgency,
  onSelectAgency,
  searchQuery,
  onSearchChange,
  alerts,
  onAlertClick,
  onSelectNav,
  hasOfflineTerminal,
  lastSyncTime,
}: AppHeaderProps) {
  const [searchOpen, setSearchOpen] = React.useState(false)
  const searchInputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus()
    }
  }, [searchOpen])

  const selectedAgencyName =
    selectedAgency === "all"
      ? "Toutes les agences"
      : (AGENCIES.find((a) => a.id === selectedAgency)?.name ??
        "Agence de Lubumbashi")

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-border bg-card/95 px-4 backdrop-blur-xs sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <SidebarTrigger className="size-8 shrink-0 text-muted-foreground hover:text-foreground" />
        <Separator orientation="vertical" className="hidden h-5 sm:block" />
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate font-heading text-base font-semibold tracking-tight text-foreground sm:text-lg">
            {pageTitle}
          </h1>
          <nav
            aria-label="Fil d'Ariane"
            className="hidden items-center gap-1.5 text-xs text-muted-foreground lg:flex"
          >
            <ChevronRight className="size-3.5 shrink-0 text-muted-foreground/60" />
            <span className="truncate whitespace-nowrap">
              {selectedAgencyName}
            </span>
          </nav>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {searchOpen ? (
          <div className="flex items-center gap-1.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Rechercher un départ, colis..."
                className="h-8 w-44 rounded-xl border-border bg-background pr-7 pl-8 text-xs sm:w-60"
                aria-label="Rechercher un départ ou un colis"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
                  aria-label="Effacer la recherche"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => {
                setSearchOpen(false)
                onSearchChange("")
              }}
              aria-label="Fermer la recherche"
              className="rounded-xl text-muted-foreground"
            >
              <X className="size-4" />
            </Button>
          </div>
        ) : (
          <Button
            variant="outline"
            size="icon-sm"
            onClick={() => setSearchOpen(true)}
            aria-label="Rechercher"
            className="size-8 rounded-xl border-border bg-background text-muted-foreground hover:text-foreground"
          >
            <Search className="size-4" />
          </Button>
        )}

        <div className="hidden md:block">
          <Select
            value={selectedAgency}
            onValueChange={(value) => onSelectAgency(value as AgencyId)}
          >
            <SelectTrigger
              className="h-8 w-[205px] rounded-xl border border-border bg-background text-xs font-medium text-foreground"
              aria-label="Sélectionner l'agence"
            >
              <span className="flex min-w-0 items-center gap-1.5">
                <MapPin className="size-3.5 shrink-0 text-brand-orange" />
                <SelectValue />
              </span>
            </SelectTrigger>
            <SelectContent align="end">
              <SelectItem value="all">Toutes les agences</SelectItem>
              {AGENCIES.map((agency) => (
                <SelectItem key={agency.id} value={agency.id}>
                  {agency.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={() => onSelectNav("terminaux")}
              className={cn(
                "hidden h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium whitespace-nowrap transition-colors sm:inline-flex",
                hasOfflineTerminal
                  ? "border-brand-orange/30 bg-accent text-foreground hover:bg-accent/80"
                  : "border-brand-green/30 bg-brand-green/10 text-foreground hover:bg-brand-green/15"
              )}
              aria-label="État de synchronisation des terminaux"
            >
              {hasOfflineTerminal ? (
                <CloudOff className="size-3.5 shrink-0 text-brand-orange" />
              ) : (
                <CloudCheck className="size-3.5 shrink-0 text-brand-green" />
              )}
              <span className="tabular-nums">Synchro {lastSyncTime}</span>
            </button>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="end" className="max-w-xs">
            <p className="text-xs leading-snug">
              Dernière synchronisation reçue : {LAST_SYNC_LABEL}.{" "}
              {hasOfflineTerminal
                ? "Au moins un terminal est hors ligne (données de démonstration)."
                : "Les terminaux de l'agence sont à jour (données de démonstration)."}
            </p>
          </TooltipContent>
        </Tooltip>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              className="relative size-8 rounded-xl border-border bg-background text-muted-foreground hover:text-foreground"
              aria-label="Notifications opérationnelles"
            >
              <Bell className="size-4" />
              {alerts.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-semibold text-primary-foreground tabular-nums">
                  {alerts.length}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Alertes opérationnelles</span>
              <span className="text-[11px] font-normal text-muted-foreground">
                Démo
              </span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {alerts.length === 0 ? (
              <div className="px-2 py-4 text-center text-xs text-muted-foreground">
                Aucune alerte pour cette agence.
              </div>
            ) : (
              alerts.map((alert) => (
                <DropdownMenuItem
                  key={alert.id}
                  onClick={() => onAlertClick(alert)}
                  className="flex cursor-pointer flex-col items-start gap-0.5 py-2"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {alert.title}
                    </span>
                    <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">
                      {alert.timestamp}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    {alert.subtitle}
                  </span>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex cursor-pointer items-center gap-2 rounded-xl p-0.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Menu utilisateur"
            >
              <Avatar className="size-8">
                <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                  {CURRENT_USER.initials}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold text-foreground">
                  {CURRENT_USER.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {CURRENT_USER.role}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {CURRENT_USER.company}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onSelectNav("utilisateurs")}>
              <User className="size-4 text-muted-foreground" />
              <span>Profil et accès</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onSelectNav("parametres")}>
              <Settings className="size-4 text-muted-foreground" />
              <span>Paramètres compagnie</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={() => onSelectNav("dashboard")}
            >
              <LogOut className="size-4" />
              <span>Session de démonstration</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
