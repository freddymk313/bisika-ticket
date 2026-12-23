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
            isCollapsed && "items-center px-3 pt-4 pb-3"
          )}
        >
          <button
            type="button"
            onClick={() => handleNavClick("dashboard")}
            className={cn(
              isCollapsed ? "flex items-center justify-center p-0" : "w-full"
            )}
            aria-label="Bisika Ticket — Tableau de bord"
          >
            {isCollapsed ? (
              // collapsed logo
                <Image
                  src="/images/bisika-mobile-logo.png"
                  alt="Bisika Ticket"
                  width={512}
                  height={512}
                  unoptimized
                  priority
                  className="size-13 object-contain"
                />
            ) : (
              <Image
                src="/images/bisika-logo.png"
                alt="Bisika Ticket"
                width={564}
                height={204}
                unoptimized
                priority
                className="h-14 w-auto object-contain"
              />
            )}
          </button>
        </SidebarHeader>

        <SidebarContent className="px-3 py-4 group-data-[collapsible=icon]:px-3.5">
          <SidebarMenu className="gap-1.5 group-data-[collapsible=icon]:items-center">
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
                      "h-10.5 cursor-pointer rounded-md px-3 text-[13.5px] text-white transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand-orange group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:[&_svg]:size-5!",
                      isActive
                        ? "bg-brand-orange font-semibold text-white hover:bg-brand-orange/95 hover:text-brand-navy active:bg-brand-orange active:text-brand-navy data-active:bg-brand-orange data-active:font-semibold data-active:text-brand-navy"
                        : "font-medium text-white/85 hover:bg-white/10 hover:text-white active:bg-white/15 active:text-white"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-10 shrink-0",
                        isActive ? "text-white" : "text-white/80"
                      )}
                    />
                    <span className="text-white group-data-[collapsible=icon]:hidden">
                      {item.label}
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )
            })}
          </SidebarMenu>
        </SidebarContent>

        <SidebarFooter className={cn(isCollapsed && "px-3.5")}>

          {!isMobile && (
            <button
              type="button"
              onClick={toggleSidebar}
              className={cn(
                "flex h-10.5 w-full cursor-pointer items-center gap-2 rounded-lg px-2 text-xs font-medium text-white/75 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange",
                isCollapsed && "justify-center px-0"
              )}
              aria-label={
                isCollapsed
                  ? "Agrandir le menu latéral"
                  : "Réduire le menu latéral"
              }
            >
              {isCollapsed ? (
                <PanelLeftOpen className="size-5 shrink-0" />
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
