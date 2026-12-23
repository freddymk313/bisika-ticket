import * as React from "react"
import { AppStateProvider } from "@/components/providers/app-state-provider"
import { DashboardShell } from "@/components/layout/dashboard-shell"
import { Skeleton } from "@/components/ui/skeleton"

export default function AppGroupLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AppStateProvider>
      <React.Suspense
        fallback={
          <div className="flex min-h-svh w-full bg-brand-surface">
            <div className="hidden w-60 shrink-0 bg-brand-navy md:block" />
            <div className="flex flex-1 flex-col gap-5 p-6">
              <Skeleton className="h-14 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
              <Skeleton className="h-80 w-full rounded-xl" />
            </div>
          </div>
        }
      >
        <DashboardShell>{children}</DashboardShell>
      </React.Suspense>
    </AppStateProvider>
  )
}
