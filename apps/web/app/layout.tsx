import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#0B2D5B",
  colorScheme: "light",
};

export const metadata: Metadata = {
  title: {
    default: "Bisika Ticket | Vos départs, mieux organisés.",
    template: "%s | Bisika Ticket",
  },
  description:
    "Gérez vos billets, vos colis, vos départs et vos opérations de transport avec Bisika Ticket.",
  applicationName: "Bisika Ticket",
  openGraph: {
    title: "Bisika Ticket | Vos départs, mieux organisés.",
    description:
      "Billetterie passagers, expédition de colis, gestion des départs et rapports en temps réel.",
    type: "website",
    locale: "fr_CD",
    siteName: "Bisika Ticket",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="fr"
      className={`${inter.variable} ${manrope.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-background text-foreground font-sans antialiased selection:bg-brand-orange/20 selection:text-brand-navy">
        {children}
      </body>
    </html>
  );
}