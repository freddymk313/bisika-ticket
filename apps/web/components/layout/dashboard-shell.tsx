"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppSidebar } from "./app-sidebar"
import { AppHeader } from "./app-header"
import { AGENCIES } from "@/lib/mock/dashboard"
import { TERMINALS } from "@/lib/mock/terminals"
import { useAppState } from "@/components/providers/app-state-provider"

function resolvePageTitle(pathname: string): string {
  if (pathname === "/sales/new") return "Nouvelle vente"
  if (pathname.startsWith("/sales/")) return "Détail de la vente"
  if (pathname === "/sales") return "Ventes"

  if (pathname === "/parcels/new") return "Nouvelle expédition"
  if (pathname.startsWith("/parcels/")) return "Détail du colis"
  if (pathname === "/parcels") return "Colis"

  if (pathname === "/departures/new") return "Nouveau départ"
  if (pathname.startsWith("/departures/")) return "Détail du départ"
  if (pathname === "/departures") return "Départs"

  if (pathname.startsWith("/reports")) return "Rapports"
  if (pathname.startsWith("/settings")) return "Paramètres"
  return "Tableau de bord"
}

interface DashboardShellProps {
  children: React.ReactNode
}

export function DashboardShell({ children }: DashboardShellProps) {
  const pathname = usePathname()
  const { selectedAgency } = useAppState()

  const filteredTerminals = React.useMemo(() => {
    if (selectedAgency === "all") return TERMINALS
    return TERMINALS.filter((t) => t.agencyId === selectedAgency)
  }, [selectedAgency])

  const hasOfflineTerminal = filteredTerminals.some(
    (t) => t.connectionState === "offline"
  )

  const lastSyncTime = React.useMemo(() => {
    if (selectedAgency === "all") return "14:32"
    return (
      AGENCIES.find((a) => a.id === selectedAgency)?.lastSyncAt ?? "14:32"
    )
  }, [selectedAgency])

  return (
    <TooltipProvider delayDuration={150}>
      <SidebarProvider
        defaultOpen
        style={
          {
            "--sidebar-width": "15rem",
            "--sidebar-width-icon": "4.75rem",
            "--sidebar": "var(--brand-navy)",
            "--sidebar-foreground": "#ffffff",
            "--sidebar-border": "rgba(255, 255, 255, 0.1)",
          } as React.CSSProperties
        }
      >
        <AppSidebar />
        <SidebarInset className="min-w-0 bg-brand-surface">
          <AppHeader
            pageTitle={resolvePageTitle(pathname)}
            hasOfflineTerminal={hasOfflineTerminal}
            lastSyncTime={lastSyncTime}
          />
          <div className="min-w-0 flex-1">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
