
import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bisika Ticket | Vos départs, mieux organisés.",
  description:
    "Gérez vos billets, vos colis, vos départs et vos opérations de transport avec Bisika Ticket.",
  applicationName: "Bisika Ticket",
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
    >
      <body className="antialiased">{children}</body>
    </html>
  );
}
