"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react"
import { AuthShell } from "./auth-shell"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export function LoginView() {
  const router = useRouter()
  const [identifier, setIdentifier] = React.useState(
    "p.mwamba@katanga-express.cd"
  )
  const [password, setPassword] = React.useState("Bisika2026!")
  const [showPassword, setShowPassword] = React.useState(false)
  const [rememberMe, setRememberMe] = React.useState(true)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    const trimmedId = identifier.trim()
    if (!trimmedId) {
      setError("Veuillez saisir votre adresse e-mail ou identifiant.")
      return
    }
    if (password.trim().length < 4) {
      setError(
        "Identifiants invalides. Vérifiez votre mot de passe et réessayez."
      )
      return
    }

    setLoading(true)
    window.setTimeout(() => {
      if (password.trim().toLowerCase() === "error") {
        setLoading(false)
        setError(
          "Identifiants incorrects. Veuillez vérifier vos informations de connexion."
        )
        return
      }
      router.push("/dashboard")
    }, 550)
  }

  return (
    <AuthShell
      title="Connexion"
      subtitle="Accédez à votre espace d'administration pour gérer la billetterie, les colis et les départs."
    >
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
            htmlFor="login-identifier"
            className="text-xs font-medium text-foreground"
          >
            E-mail ou identifiant
          </label>
          <Input
            id="login-identifier"
            type="text"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="nom@compagnie.cd"
            className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="login-password"
              className="text-xs font-medium text-foreground"
            >
              Mot de passe
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-brand-navy hover:text-brand-orange transition-colors"
            >
              Mot de passe oublié ?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Votre mot de passe"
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

        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground select-none">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="size-4 rounded border-border accent-brand-navy"
          />
          <span>Se souvenir de moi</span>
        </label>

        <Button
          type="submit"
          disabled={loading}
          className="mt-1 h-10 w-full cursor-pointer rounded-xl bg-brand-navy text-sm font-semibold text-white hover:bg-brand-navy/92"
        >
          {loading ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Connexion en cours...</span>
            </>
          ) : (
            <span>Se connecter</span>
          )}
        </Button>

        <p className="text-center text-[11px] leading-snug text-muted-foreground">
          Accès réservé au personnel autorisé. Les identifiants préremplis
          ouvrent la démonstration.
        </p>
      </form>
    </AuthShell>
  )
}
