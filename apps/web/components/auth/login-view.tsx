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
  const [orgSlug, setOrgSlug] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [rememberMe, setRememberMe] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    const trimmedSlug = orgSlug.trim().toLowerCase()
    const trimmedEmail = email.trim().toLowerCase()

    if (!trimmedSlug || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(trimmedSlug)) {
      setError("Veuillez saisir un identifiant de compagnie valide.")
      return
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Veuillez saisir une adresse e-mail valide.")
      return
    }
    if (!password) {
      setError("Veuillez saisir votre mot de passe.")
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          orgSlug: trimmedSlug,
          email: trimmedEmail,
          password,
          rememberMe,
        }),
      })

      const data = (await response.json().catch(() => null)) as {
        error?: { message?: string }
      } | null

      if (!response.ok) {
        setError(
          data?.error?.message ??
            "Identifiants incorrects ou compte indisponible."
        )
        return
      }

      router.push("/dashboard")
      router.refresh()
    } catch {
      setError("Impossible de contacter le serveur. Veuillez réessayer.")
    } finally {
      setLoading(false)
    }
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
            htmlFor="login-org-slug"
            className="text-xs font-medium text-foreground"
          >
            Identifiant de compagnie
          </label>
          <Input
            id="login-org-slug"
            type="text"
            autoComplete="organization"
            autoCapitalize="none"
            spellCheck={false}
            value={orgSlug}
            onChange={(e) => setOrgSlug(e.target.value)}
            placeholder="ex. katanga-express"
            className="h-10 rounded-xl border border-border bg-background px-3 text-sm"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="login-email"
            className="text-xs font-medium text-foreground"
          >
            Adresse e-mail
          </label>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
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
          <span>Rester connecté sur cet appareil</span>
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
          Accès réservé au personnel autorisé des compagnies partenaires.
        </p>
      </form>
    </AuthShell>
  )
}
