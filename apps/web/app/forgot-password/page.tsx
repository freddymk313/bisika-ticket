import type { Metadata } from "next"
import { ForgotPasswordView } from "@/components/auth/forgot-password-view"

export const metadata: Metadata = {
  title: "Mot de passe oublié",
  description: "Réinitialisez l'accès à votre compte Bisika Ticket.",
}

export default function ForgotPasswordPage() {
  return <ForgotPasswordView />
}
