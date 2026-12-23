"use client"

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BarChart3,
  Bus,
  Home,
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
  href: string
  icon: React.ComponentType<{ className?: string }>
}

export const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Tableau de bord", href: "/dashboard", icon: Home },
  { id: "ventes", label: "Ventes", href: "/sales", icon: ShoppingCart },
  { id: "colis", label: "Colis", href: "/parcels", icon: Package },
  { id: "departs", label: "Départs", href: "/departures", icon: Bus },
  { id: "rapports", label: "Rapports", href: "/reports", icon: BarChart3 },
  { id: "parametres", label: "Paramètres", href: "/settings", icon: Settings },
]

export function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") {
    return pathname === "/dashboard" || pathname === "/"
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AppSidebar() {
  const pathname = usePathname()
  const { state, toggleSidebar, isMobile, setOpenMobile } = useSidebar()
  const isCollapsed = state === "collapsed" && !isMobile

  const handleLinkClick = () => {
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
          <Link
            href="/dashboard"
            onClick={handleLinkClick}
            className={cn(
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-orange rounded-lg",
              isCollapsed ? "flex items-center justify-center p-0" : "w-full"
            )}
            aria-label="Bisika Ticket — Tableau de bord"
          >
            {isCollapsed ? (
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
          </Link>
        </SidebarHeader>

        <SidebarContent className="px-3 py-4 group-data-[collapsible=icon]:px-3.5">
          <SidebarMenu className="gap-1.5 group-data-[collapsible=icon]:items-center">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = isNavItemActive(pathname, item.href)
              return (
                <SidebarMenuItem key={item.id}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive}
                    tooltip={item.label}
                    className={cn(
                      "h-10.5 cursor-pointer rounded-md px-3 text-[13.5px] text-white transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-brand-orange group-data-[collapsible=icon]:size-10! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! group-data-[collapsible=icon]:[&_svg]:size-5!",
                      isActive
                        ? "bg-brand-orange font-semibold text-white hover:bg-brand-orange/90 hover:text-white active:bg-brand-orange active:text-white data-active:bg-brand-orange data-active:font-semibold data-active:text-white"
                        : "font-medium text-white/85 hover:bg-white/10 hover:text-white active:bg-white/15 active:text-white"
                    )}
                  >
                    <Link href={item.href} onClick={handleLinkClick}>
                      <Icon
                        className={cn(
                          "size-4 shrink-0",
                          isActive ? "text-white" : "text-white/80"
                        )}
                      />
                      <span className="text-white group-data-[collapsible=icon]:hidden">
                        {item.label}
                      </span>
                    </Link>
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
