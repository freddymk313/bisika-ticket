import type { Metadata } from "next"
import { DeparturesListView } from "@/components/departures/departures-list-view"

export const metadata: Metadata = {
  title: "Départs",
}

export default function DeparturesPage() {
  return <DeparturesListView />
}
