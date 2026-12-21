"use client"

import * as React from "react"
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AppSidebar, type NavSectionId } from "./app-sidebar"
import { AppHeader } from "./app-header"
import {
  DEFAULT_AGENCY_ID,
  OPERATIONAL_ALERTS,
  AGENCIES,
  type AgencyId,
  type OperationalAlert,
} from "@/lib/mock/dashboard"
import { TERMINALS } from "@/lib/mock/terminals"
import { DashboardOverview } from "@/components/dashboard/dashboard-overview"

const NAV_TITLES: Record<NavSectionId, string> = {
  dashboard: "Tableau de bord",
  billetterie: "Billetterie",
  colis: "Colis",
  departs: "Départs",
  agences: "Agences",
  flotte: "Flotte",
  itineraires: "Itinéraires et tarifs",
  caisse: "Caisse",
  rapports: "Rapports",
  utilisateurs: "Utilisateurs",
  terminaux: "Terminaux",
  parametres: "Paramètres",
}

const SECTION_SCROLL_MAP: Partial<Record<NavSectionId, string>> = {
  dashboard: "section-top",
  departs: "section-departures",
  colis: "section-parcels",
  caisse: "section-finance",
  rapports: "section-finance",
  terminaux: "section-terminals",
}

export function DashboardShell() {
  const [activeNav, setActiveNav] = React.useState<NavSectionId>("dashboard")
  const [selectedAgency, setSelectedAgency] =
    React.useState<AgencyId>(DEFAULT_AGENCY_ID)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [focusedAlert, setFocusedAlert] =
    React.useState<OperationalAlert | null>(null)
  const [moduleNotice, setModuleNotice] = React.useState<string | null>(null)

  const filteredAlerts = React.useMemo(() => {
    if (selectedAgency === "all") return OPERATIONAL_ALERTS
    return OPERATIONAL_ALERTS.filter((a) => a.agencyId === selectedAgency)
  }, [selectedAgency])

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
      const element = document.getElementById(targetId)
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" })
      }
    } else {
      setModuleNotice(
        `Le module « ${NAV_TITLES[id]} » sera raccordé après la validation du tableau de bord V1.0. Les données affichées ci-dessous sont une démonstration.`
      )
    }
  }, [])

  return (
    <TooltipProvider delayDuration={150}>
      <SidebarProvider defaultOpen>
        <AppSidebar
          activeNav={activeNav}
          onSelectNav={handleSelectNav}
          selectedAgency={selectedAgency}
          onSelectAgency={(agency) => {
            setSelectedAgency(agency)
            setModuleNotice(null)
          }}
        />
        <SidebarInset className="min-w-0 bg-background">
          <AppHeader
            pageTitle={NAV_TITLES[activeNav]}
            selectedAgency={selectedAgency}
            onSelectAgency={setSelectedAgency}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            alerts={filteredAlerts}
            onAlertClick={(alert) => setFocusedAlert(alert)}
            onSelectNav={handleSelectNav}
            hasOfflineTerminal={hasOfflineTerminal}
            lastSyncTime={lastSyncTime}
          />
          <div id="section-top" className="min-w-0 flex-1">
            <DashboardOverview
              selectedAgency={selectedAgency}
              onSelectAgency={setSelectedAgency}
              searchQuery={searchQuery}
              onClearSearch={() => setSearchQuery("")}
              alerts={filteredAlerts}
              focusedAlert={focusedAlert}
              onFocusedAlertChange={setFocusedAlert}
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
