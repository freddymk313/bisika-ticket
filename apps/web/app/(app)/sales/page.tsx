import type { Metadata } from "next"
import { SalesListView } from "@/components/sales/sales-list-view"

export const metadata: Metadata = {
  title: "Ventes",
}

export default function SalesPage() {
  return <SalesListView />
}
