import type { Metadata } from "next"
import { ParcelsListView } from "@/components/parcels/parcels-list-view"

export const metadata: Metadata = {
  title: "Colis",
}

export default function ParcelsPage() {
  return <ParcelsListView />
}
