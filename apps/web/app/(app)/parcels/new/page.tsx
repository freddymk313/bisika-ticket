import type { Metadata } from "next"
import { NewParcelView } from "@/components/parcels/new-parcel-view"

export const metadata: Metadata = {
  title: "Nouvelle expédition",
}

export default function NewParcelPage() {
  return <NewParcelView />
}
