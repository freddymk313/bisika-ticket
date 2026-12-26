import { Suspense } from "react"
import type { Metadata } from "next"
import { ResetPasswordView } from "@/components/auth/reset-password-view"

export const metadata: Metadata = {
  title: "Réinitialiser le mot de passe",
  description: "Définissez un nouveau mot de passe pour votre compte Bisika Ticket.",
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordView />
    </Suspense>
  )
}
