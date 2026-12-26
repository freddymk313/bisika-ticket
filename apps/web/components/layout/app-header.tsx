"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CloudCheck,
  CloudOff,
  LogOut,
  MapPin,
  Settings,
  User,
} from "lucide-react"
import { SidebarTrigger } from "@/components/ui/sidebar"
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
import {
  AGENCIES,
  LAST_SYNC_LABEL,
  type AgencyId,
} from "@/lib/mock/dashboard"
import { useAppState } from "@/components/providers/app-state-provider"
import { cn } from "@/lib/utils"

interface AppHeaderProps {
  pageTitle: string
  hasOfflineTerminal: boolean
  lastSyncTime: string
}

export function AppHeader({
  pageTitle,
  hasOfflineTerminal,
  lastSyncTime,
}: AppHeaderProps) {
  const router = useRouter()
  const { selectedAgency, setSelectedAgency, userProfile } = useAppState()

  return (
    <header className="sticky top-0 z-20 flex h-16 sm:h-19 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <SidebarTrigger className="size-9 md:hidden shrink-0 rounded-lg border border-border text-muted-foreground hover:text-brand-navy" />
        <h1 className="truncate font-heading text-base sm:text-xl md:text-lg font-bold tracking-tight text-brand-navy">
          {pageTitle}
        </h1>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium whitespace-nowrap",
                hasOfflineTerminal
                  ? "bg-brand-orange/15 text-amber-800"
                  : "bg-brand-green/12 text-emerald-700"
              )}
              aria-label="État de synchronisation"
            >
              {hasOfflineTerminal ? (
                <CloudOff className="size-3.5 shrink-0 text-brand-orange" />
              ) : (
                <CloudCheck className="size-3.5 shrink-0 text-brand-green" />
              )}
              <span className="hidden sm:inline">
                {hasOfflineTerminal ? "Synchro en attente" : "En ligne"}
              </span>
              <span className="hidden text-current/60 md:inline">·</span>
              <span className="hidden tabular-nums md:inline">
                {lastSyncTime}
              </span>
            </div>
          </TooltipTrigger>
          <TooltipContent side="bottom" align="end" className="max-w-xs">
            <p className="text-xs leading-snug">
              Dernière synchronisation reçue : {LAST_SYNC_LABEL}.{" "}
              {hasOfflineTerminal
                ? "Au moins un terminal est hors ligne (données de démonstration)."
                : "Terminaux synchronisés (données de démonstration)."}
            </p>
          </TooltipContent>
        </Tooltip>

        <div className="hidden sm:block">
          <Select
            value={selectedAgency}
            onValueChange={(value) => setSelectedAgency(value as AgencyId)}
          >
            <SelectTrigger
              className="h-8 w-[196px] rounded-xl border border-border bg-background text-xs font-medium text-foreground"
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

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex cursor-pointer items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label="Menu utilisateur"
            >
              <Avatar className="size-8">
                <AvatarFallback className="bg-brand-navy text-xs font-semibold text-white">
                  {userProfile.initials}
                </AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-0.5">
                <p className="text-sm font-semibold text-foreground">
                  {userProfile.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {userProfile.role}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {userProfile.company}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/settings?tab=profil">
                <User className="size-4 text-muted-foreground" />
                <span>Profil</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings">
                <Settings className="size-4 text-muted-foreground" />
                <span>Paramètres</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onClick={async () => {
                try {
                  await fetch("/api/v1/auth/logout", {
                    method: "POST",
                    credentials: "same-origin",
                  })
                } finally {
                  router.push("/login")
                  router.refresh()
                }
              }}
            >
              <LogOut className="size-4" />
              <span>Se déconnecter</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  )
}
