"use client"

import * as React from "react"
import Link from "next/link"
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2 } from "lucide-react"
import { AuthShell } from "./auth-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function ForgotPasswordView() {
  const [email, setEmail] = React.useState("")
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [sent, setSent] = React.useState(false)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    const trimmed = email.trim()
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Veuillez saisir une adresse e-mail valide.")
      return
    }
    setLoading(true)
    window.setTimeout(() => {
      setLoading(false)
      setSent(true)
    }, 500)
  }

  return (
    <AuthShell
      title="Mot de passe oublié"
      subtitle="Saisissez votre adresse e-mail professionnelle pour recevoir un lien de réinitialisation."
    >
      {sent ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-brand-green/30 bg-brand-green/10 px-3.5 py-3 text-xs text-foreground">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-green" />
            <div className="space-y-1">
              <p className="font-semibold text-brand-navy">
                Demande enregistrée (démonstration)
              </p>
              <p className="leading-relaxed text-muted-foreground">
                Si un compte correspond à <span className="font-medium text-foreground">{email}</span>, un message contenant le lien de réinitialisation sera envoyé.
              </p>
            </div>
          </div>

          <Button
            asChild
            variant="outline"
            className="h-10 w-full rounded-xl text-sm font-medium"
          >
            <Link href="/reset-password">
              Simuler la réinitialisation
            </Link>
          </Button>

          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-brand-navy hover:text-brand-orange transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            Retour à la connexion
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/8 px-3.5 py-2.5 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="forgot-email"
              className="text-xs font-medium text-foreground"
            >
              Adresse e-mail
            </label>
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nom@compagnie.cd"
              className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
              required
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="h-10 w-full cursor-pointer rounded-xl bg-brand-navy text-sm font-semibold text-white hover:bg-brand-navy/92"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Envoi en cours...</span>
              </>
            ) : (
              <span>Envoyer le lien</span>
            )}
          </Button>

          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-brand-navy transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            Retour à la connexion
          </Link>
        </form>
      )}
    </AuthShell>
  )
}
