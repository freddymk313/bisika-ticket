import type { Metadata } from "next"
import { DashboardShell } from "@/components/layout/dashboard-shell"

export const metadata: Metadata = {
  title: "Tableau de bord | Bisika Ticket",
  description:
    "Suivez les ventes de billets, les colis, les départs, la caisse et l'état des terminaux de votre compagnie.",
}

export default function DashboardPage() {
  return <DashboardShell />
}
