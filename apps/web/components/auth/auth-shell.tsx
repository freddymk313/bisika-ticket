import * as React from "react"
import Image from "next/image"

interface AuthShellProps {
  title: string
  subtitle: string
  children: React.ReactNode
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-brand-surface px-4 py-10">
      <div className="w-full max-w-[420px]">
        <div className="mb-7 flex flex-col items-center text-center">
          <Image
            src="/images/bisika-logo-light.png"
            alt="Bisika Ticket"
            width={564}
            height={204}
            unoptimized
            priority
            className="h-12 w-auto object-contain"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Vos départs, mieux organisés.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-[0_1px_3px_rgba(11,45,91,0.06)] sm:p-7">
          <div className="mb-5">
            <h1 className="font-heading text-xl font-bold tracking-tight text-brand-navy">
              {title}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {subtitle}
            </p>
          </div>
          {children}
        </div>

        <p className="mt-6 text-center text-[11px] text-muted-foreground">
          Plateforme interne de gestion · Mode démonstration V1.0
        </p>
      </div>
    </div>
  )
}
