"use client"

import * as React from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppSidebar, type NavSectionId } from "./app-sidebar"
import { AppHeader } from "./app-header"
import {
  AGENCIES,
  DEFAULT_AGENCY_ID,
  type AgencyId,
} from "@/lib/mock/dashboard"
import { TERMINALS } from "@/lib/mock/terminals"
import { DashboardOverview } from "@/components/dashboard/dashboard-overview"

const NAV_TITLES: Record<NavSectionId, string> = {
  dashboard: "Tableau de bord",
  ventes: "Ventes",
  colis: "Colis",
  departs: "Départs",
  rapports: "Rapports",
  parametres: "Paramètres",
}

const SECTION_SCROLL_MAP: Partial<Record<NavSectionId, string>> = {
  dashboard: "section-top",
  ventes: "section-sales",
  departs: "section-departures",
}

export function DashboardShell() {
  const [activeNav, setActiveNav] = React.useState<NavSectionId>("dashboard")
  const [selectedAgency, setSelectedAgency] =
    React.useState<AgencyId>(DEFAULT_AGENCY_ID)
  const [moduleNotice, setModuleNotice] = React.useState<string | null>(null)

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

  const handleSelectNav = React.useCallback((id: NavSectionId) => {
    setActiveNav(id)
    const targetId = SECTION_SCROLL_MAP[id]
    if (targetId) {
      setModuleNotice(null)
      document
        .getElementById(targetId)
        ?.scrollIntoView({ behavior: "smooth", block: "start" })
    } else {
      setModuleNotice(
        `Le module « ${NAV_TITLES[id]} » sera raccordé prochainement. La vue principale présente les données de démonstration.`
      )
    }
  }, [])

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
        <AppSidebar
          activeNav={activeNav}
          onSelectNav={handleSelectNav}
          selectedAgency={selectedAgency}
          onSelectAgency={(agency) => {
            setSelectedAgency(agency)
            setModuleNotice(null)
          }}
        />
        <SidebarInset className="min-w-0 bg-brand-surface">
          <AppHeader
            pageTitle={NAV_TITLES[activeNav]}
            selectedAgency={selectedAgency}
            onSelectAgency={setSelectedAgency}
            onSelectNav={handleSelectNav}
            hasOfflineTerminal={hasOfflineTerminal}
            lastSyncTime={lastSyncTime}
          />
          <div id="section-top" className="min-w-0 flex-1">
            <DashboardOverview
              selectedAgency={selectedAgency}
              onSelectAgency={setSelectedAgency}
              moduleNotice={moduleNotice}
              onDismissModuleNotice={() => setModuleNotice(null)}
              lastSyncTime={lastSyncTime}
            />
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  )
}
