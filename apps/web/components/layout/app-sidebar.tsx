"use client"

import * as React from "react"
import Image from "next/image"
import {
  LayoutDashboard,
  Ticket,
  Package,
  Bus,
  Building2,
  Truck,
  Route,
  Wallet,
  BarChart3,
  Users,
  Smartphone,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronsUpDown,
  MapPin,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  AGENCIES,
  CURRENT_USER,
  type AgencyId,
} from "@/lib/mock/dashboard"
import { cn } from "@/lib/utils"

export type NavSectionId =
  | "dashboard"
  | "billetterie"
  | "colis"
  | "departs"
  | "agences"
  | "flotte"
  | "itineraires"
  | "caisse"
  | "rapports"
  | "utilisateurs"
  | "terminaux"
  | "parametres"

type NavItem = {
  id: NavSectionId
  label: string
  icon: React.ComponentType<{ className?: string }>
}

type NavGroup = {
  label: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Menu principal",
    items: [{ id: "dashboard", label: "Tableau de bord", icon: LayoutDashboard }],
  },
  {
    label: "Opérations",
    items: [
      { id: "billetterie", label: "Billetterie", icon: Ticket },
      { id: "colis", label: "Colis", icon: Package },
      { id: "departs", label: "Départs", icon: Bus },
    ],
  },
  {
    label: "Gestion",
    items: [
      { id: "agences", label: "Agences", icon: Building2 },
      { id: "flotte", label: "Flotte", icon: Truck },
      { id: "itineraires", label: "Itinéraires et tarifs", icon: Route },
    ],
  },
  {
    label: "Finances",
    items: [
      { id: "caisse", label: "Caisse", icon: Wallet },
      { id: "rapports", label: "Rapports", icon: BarChart3 },
    ],
  },
  {
    label: "Administration",
    items: [
      { id: "utilisateurs", label: "Utilisateurs", icon: Users },
      { id: "terminaux", label: "Terminaux", icon: Smartphone },
      { id: "parametres", label: "Paramètres", icon: Settings },
    ],
  },
]

interface AppSidebarProps {
  activeNav: NavSectionId
  onSelectNav: (id: NavSectionId) => void
  selectedAgency: AgencyId
  onSelectAgency: (agency: AgencyId) => void
}

export function AppSidebar({
  activeNav,
  onSelectNav,
  selectedAgency,
  onSelectAgency,
}: AppSidebarProps) {
  const { state, toggleSidebar, isMobile, setOpenMobile } = useSidebar()
  const isCollapsed = state === "collapsed" && !isMobile

  const selectedAgencyLabel =
    selectedAgency === "all"
      ? "Toutes les agences"
      : (AGENCIES.find((a) => a.id === selectedAgency)?.name ??
        "Agence de Lubumbashi")

  const handleNavClick = (id: NavSectionId) => {
    onSelectNav(id)
    if (isMobile) {
      setOpenMobile(false)
    }
  }

  return (
    <Sidebar
      collapsible="icon"
      variant="sidebar"
      className="border-r border-sidebar-border"
    >
      <SidebarHeader className="px-4 pt-5 pb-3 group-data-[collapsible=icon]:px-2">
        <button
          type="button"
          onClick={() => handleNavClick("dashboard")}
          className={cn(
            "flex w-full items-center gap-2 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-ring",
            isCollapsed ? "justify-center" : "justify-start"
          )}
          aria-label="Bisika Ticket — Retour au tableau de bord"
        >
          {isCollapsed ? (
            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-card">
              <Image
                src="/images/bisika-logo.png"
                alt="Bisika Ticket"
                width={564}
                height={204}
                unoptimized
                priority
                className="h-8 w-auto max-w-none object-contain object-left"
              />
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <Image
                src="/images/bisika-logo.png"
                alt="Bisika Ticket"
                width={564}
                height={204}
                unoptimized
                priority
                className="h-9 w-auto object-contain object-left"
              />
              <span className="text-[11px] leading-tight text-muted-foreground">
                Vos départs, mieux organisés.
              </span>
            </div>
          )}
        </button>
      </SidebarHeader>

      <SidebarContent className="px-2 pb-2">
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.label} className="px-1.5 py-1.5">
            <SidebarGroupLabel className="h-7 px-2.5 text-[11px] font-semibold tracking-wider text-muted-foreground/80">
              {group.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon
                  const isActive = activeNav === item.id
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={isActive}
                        tooltip={item.label}
                        onClick={() => handleNavClick(item.id)}
                        className={cn(
                          "h-9 cursor-pointer rounded-xl px-2.5 text-[13px] font-medium transition-colors duration-150",
                          isActive
                            ? "bg-primary text-primary-foreground shadow-xs hover:bg-primary/95 hover:text-primary-foreground data-active:bg-primary data-active:text-primary-foreground"
                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        )}
                      >
                        <Icon
                          className={cn(
                            "size-4 shrink-0",
                            isActive
                              ? "text-brand-orange"
                              : "text-muted-foreground"
                          )}
                        />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarSeparator className="mx-3" />

      <SidebarFooter className="gap-2 p-3 group-data-[collapsible=icon]:p-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                "flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-secondary/40 p-2 text-left transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                isCollapsed && "justify-center border-transparent bg-transparent p-1.5"
              )}
              aria-label="Changer d'agence"
            >
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MapPin className="size-4" />
              </div>
              {!isCollapsed && (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] leading-tight text-muted-foreground">
                      Agence active
                    </p>
                    <p className="truncate text-xs font-semibold text-foreground">
                      {selectedAgencyLabel}
                    </p>
                  </div>
                  <ChevronsUpDown className="size-3.5 shrink-0 text-muted-foreground" />
                </>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-60">
            <DropdownMenuLabel>Sélectionner une agence</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onSelectAgency("all")}>
              <Building2 className="size-4 text-muted-foreground" />
              <span className="flex-1">Toutes les agences</span>
              {selectedAgency === "all" && (
                <span className="text-xs font-semibold text-brand-orange">
                  Active
                </span>
              )}
            </DropdownMenuItem>
            {AGENCIES.map((agency) => (
              <DropdownMenuItem
                key={agency.id}
                onClick={() => onSelectAgency(agency.id)}
              >
                <MapPin className="size-4 text-muted-foreground" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{agency.name}</span>
                  <span className="text-[11px] text-muted-foreground">
                    Synchro : {agency.lastSyncAt}
                  </span>
                </div>
                {selectedAgency === agency.id && (
                  <span className="text-xs font-semibold text-brand-orange">
                    Active
                  </span>
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {!isCollapsed && (
          <div className="flex items-center gap-2.5 rounded-xl px-1.5 py-1">
            <Avatar className="size-8 shrink-0">
              <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                {CURRENT_USER.initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">
                {CURRENT_USER.name}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {CURRENT_USER.company}
              </p>
            </div>
          </div>
        )}

        {!isMobile && (
          <button
            type="button"
            onClick={toggleSidebar}
            className={cn(
              "flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isCollapsed && "justify-center px-0"
            )}
            aria-label={
              isCollapsed ? "Agrandir le menu latéral" : "Réduire le menu latéral"
            }
          >
            {isCollapsed ? (
              <PanelLeftOpen className="size-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="size-4 shrink-0" />
                <span>Réduire</span>
              </>
            )}
          </button>
        )}
      </SidebarFooter>
    </Sidebar>
  )
}
