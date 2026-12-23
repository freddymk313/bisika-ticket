"use client"

import * as React from "react"
import Image from "next/image"
import {
  BarChart3,
  Bus,
  Building2,
  ChevronsUpDown,
  Home,
  MapPin,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingCart,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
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
  | "ventes"
  | "colis"
  | "departs"
  | "rapports"
  | "parametres"

type NavItem = {
  id: NavSectionId
  label: string
  icon: React.ComponentType<{ className?: string }>
}

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Tableau de bord", icon: Home },
  { id: "ventes", label: "Ventes", icon: ShoppingCart },
  { id: "colis", label: "Colis", icon: Package },
  { id: "departs", label: "Départs", icon: Bus },
  { id: "rapports", label: "Rapports", icon: BarChart3 },
  { id: "parametres", label: "Paramètres", icon: Settings },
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
      className="border-r-0 bg-brand-navy text-white"
    >
      <div className="flex h-full w-full flex-col bg-brand-navy text-white">
        <SidebarHeader
          className={cn(
            "px-4 pt-5 pb-4",
            isCollapsed && "items-center px-2 pt-4 pb-3"
          )}
        >
          <button
            type="button"
            onClick={() => handleNavClick("dashboard")}
            className={cn(
              "flex cursor-pointer items-center justify-center rounded-xl bg-white transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange",
              isCollapsed ? "size-9 overflow-hidden p-1" : "w-full px-3 py-2"
            )}
            aria-label="Bisika Ticket — Tableau de bord"
          >
            {isCollapsed ? (
              <div className="relative h-7 w-7 overflow-hidden">
                <Image
                  src="/images/bisika-logo.png"
                  alt="Bisika Ticket"
                  width={564}
                  height={204}
                  unoptimized
                  priority
                  className="h-7 w-auto max-w-none object-contain object-left"
                />
              </div>
            ) : (
              <Image
                src="/images/bisika-logo.png"
                alt="Bisika Ticket"
                width={564}
                height={204}
                unoptimized
                priority
                className="h-9 w-auto object-contain"
              />
            )}
          </button>
        </SidebarHeader>

        <SidebarContent className="px-3 py-2 group-data-[collapsible=icon]:px-2">
          <SidebarMenu className="gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = activeNav === item.id
              return (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    isActive={isActive}
                    tooltip={item.label}
                    onClick={() => handleNavClick(item.id)}
                    className={cn(
                      "h-10 cursor-pointer rounded-xl px-3 text-[13.5px] transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand-orange",
                      isActive
                        ? "bg-brand-orange font-semibold text-brand-navy hover:bg-brand-orange/95 hover:text-brand-navy active:bg-brand-orange active:text-brand-navy data-active:bg-brand-orange data-active:font-semibold data-active:text-brand-navy"
                        : "font-medium text-white/85 hover:bg-white/10 hover:text-white active:bg-white/15 active:text-white"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        isActive ? "text-brand-navy" : "text-white/80"
                      )}
                    />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarContent>

        <SidebarFooter className="mt-auto gap-2 border-t border-white/10 p-3 group-data-[collapsible=icon]:p-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2.5 rounded-xl bg-white/8 p-2 text-left transition-colors hover:bg-white/14 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange",
                  isCollapsed && "justify-center bg-transparent p-1.5"
                )}
                aria-label="Changer d'agence"
              >
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/12 text-brand-orange">
                  <MapPin className="size-4" />
                </div>
                {!isCollapsed && (
                  <>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] leading-tight text-white/60">
                        {CURRENT_USER.company}
                      </p>
                      <p className="truncate text-xs font-medium text-white">
                        {selectedAgencyLabel}
                      </p>
                    </div>
                    <ChevronsUpDown className="size-3.5 shrink-0 text-white/60" />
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
                  <span className="flex-1 truncate">{agency.name}</span>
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
              <Avatar className="size-8 shrink-0 border border-white/15">
                <AvatarFallback className="bg-white/15 text-xs font-semibold text-white">
                  {CURRENT_USER.initials}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">
                  {CURRENT_USER.name}
                </p>
                <p className="truncate text-[11px] text-white/65">
                  {CURRENT_USER.role}
                </p>
              </div>
            </div>
          )}

          {!isMobile && (
            <button
              type="button"
              onClick={toggleSidebar}
              className={cn(
                "flex h-8 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange",
                isCollapsed && "justify-center px-0"
              )}
              aria-label={
                isCollapsed
                  ? "Agrandir le menu latéral"
                  : "Réduire le menu latéral"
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
      </div>
    </Sidebar>
  )
}
