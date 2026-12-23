import type { Metadata } from "next"
import { LoginView } from "@/components/auth/login-view"

export const metadata: Metadata = {
  title: "Connexion",
  description: "Connectez-vous à l'espace d'administration Bisika Ticket.",
}

export default function LoginPage() {
  return <LoginView />
}
