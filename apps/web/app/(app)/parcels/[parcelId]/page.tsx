import * as React from "react"
import type { Metadata } from "next"
import { ParcelDetailView } from "@/components/parcels/parcel-detail-view"
import { Skeleton } from "@/components/ui/skeleton"

export const metadata: Metadata = {
  title: "Détail du colis",
}

export default function ParcelDetailPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex w-full flex-col gap-4 p-6">
          <Skeleton className="h-8 w-56 rounded-lg" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      }
    >
      <ParcelDetailView />
    </React.Suspense>
  )
}
