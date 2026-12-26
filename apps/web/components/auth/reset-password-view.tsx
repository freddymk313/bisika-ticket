"use client"

import * as React from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react"
import { AuthShell } from "./auth-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function ResetPasswordView() {
  const searchParams = useSearchParams()
  const token = searchParams.get("token")?.trim() ?? ""

  const [password, setPassword] = React.useState("")
  const [confirm, setConfirm] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [showConfirm, setShowConfirm] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [doneMessage, setDoneMessage] = React.useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!token) {
      setError(
        "Lien de réinitialisation incomplet ou expiré. Veuillez effectuer une nouvelle demande."
      )
      return
    }
    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.")
      return
    }
    if (password !== confirm) {
      setError("Les deux mots de passe ne correspondent pas.")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/v1/auth/reset-password", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token,
          newPassword: password,
        }),
      })

      const data = (await response.json().catch(() => null)) as {
        message?: string
        error?: { message?: string }
      } | null

      if (!response.ok) {
        setError(
          data?.error?.message ?? "Lien de réinitialisation invalide ou expiré."
        )
        return
      }

      setDoneMessage(
        data?.message ??
          "Votre mot de passe a été mis à jour. Veuillez vous reconnecter."
      )
    } catch {
      setError("Impossible de contacter le serveur. Veuillez réessayer.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Réinitialiser le mot de passe"
      subtitle="Choisissez un nouveau mot de passe d'au moins 8 caractères pour votre compte."
    >
      {doneMessage ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-brand-green/30 bg-brand-green/10 px-3.5 py-3 text-xs text-foreground">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-green" />
            <div className="space-y-1">
              <p className="font-semibold text-brand-navy">
                Mot de passe mis à jour
              </p>
              <p className="text-muted-foreground">{doneMessage}</p>
            </div>
          </div>

          <Button
            asChild
            className="h-10 w-full rounded-xl bg-brand-navy text-sm font-semibold text-white hover:bg-brand-navy/92"
          >
            <Link href="/login">Retour à la connexion</Link>
          </Button>
        </div>
      ) : !token ? (
        <div className="flex flex-col gap-4">
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/8 px-3.5 py-2.5 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>
              Ce lien de réinitialisation est incomplet ou expiré. Veuillez
              demander un nouveau lien.
            </span>
          </div>

          <Button
            asChild
            className="h-10 w-full rounded-xl bg-brand-navy text-sm font-semibold text-white hover:bg-brand-navy/92"
          >
            <Link href="/forgot-password">Demander un nouveau lien</Link>
          </Button>

          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-brand-navy transition-colors"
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
              htmlFor="reset-password"
              className="text-xs font-medium text-foreground"
            >
              Nouveau mot de passe
            </label>
            <div className="relative">
              <Input
                id="reset-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 caractères"
                className="h-10 rounded-xl border border-border bg-background pr-10 pl-3 text-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? "Masquer le mot de passe"
                    : "Afficher le mot de passe"
                }
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-md p-1 text-muted-foreground hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="reset-confirm"
              className="text-xs font-medium text-foreground"
            >
              Confirmer le mot de passe
            </label>
            <div className="relative">
              <Input
                id="reset-confirm"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Retapez le mot de passe"
                className="h-10 rounded-xl border border-border bg-background pr-10 pl-3 text-sm"
                required
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={
                  showConfirm
                    ? "Masquer la confirmation"
                    : "Afficher la confirmation"
                }
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-md p-1 text-muted-foreground hover:text-foreground"
              >
                {showConfirm ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="h-10 w-full cursor-pointer rounded-xl bg-brand-navy text-sm font-semibold text-white hover:bg-brand-navy/92"
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                <span>Mise à jour...</span>
              </>
            ) : (
              <span>Enregistrer le mot de passe</span>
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
