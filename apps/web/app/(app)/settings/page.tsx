import * as React from "react"
import type { Metadata } from "next"
import { SettingsView } from "@/components/settings/settings-view"
import { Skeleton } from "@/components/ui/skeleton"

export const metadata: Metadata = {
  title: "Paramètres",
}

export default function SettingsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex w-full flex-col gap-4 p-6">
          <Skeleton className="h-8 w-44 rounded-lg" />
          <Skeleton className="h-10 w-full max-w-2xl rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      }
    >
      <SettingsView />
    </React.Suspense>
  )
}
