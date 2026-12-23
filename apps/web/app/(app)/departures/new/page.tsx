import type { Metadata } from "next"
import { NewDepartureView } from "@/components/departures/new-departure-view"

export const metadata: Metadata = {
  title: "Nouveau départ",
}

export default function NewDeparturePage() {
  return <NewDepartureView />
}
