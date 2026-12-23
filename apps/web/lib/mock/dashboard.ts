export type AgencyId = "all" | "lsh" | "lik" | "kol" | "kas"

export type Agency = {
  id: Exclude<AgencyId, "all">
  code: string
  name: string
  city: string
  lastSyncAt: string
}

export type Currency = "CDF" | "USD"

export type AlertSeverity = "warning" | "critical" | "info"

export type OperationalAlert = {
  id: string
  agencyId: Exclude<AgencyId, "all">
  type: "departure_ready" | "cash_variance"
  severity: AlertSeverity
  title: string
  subtitle: string
  detail: string
  meta: string
  actionLabel: string
  reference: string
  timestamp: string
}

export type AgencyKpi = {
  ticketsSold: number
  ticketsDelta: string
  parcelsRegistered: number
  parcelsDelta: string
  busesReady: number
  busesTotal: number
  departuresTotal: number
  departuresReady: number
  departuresActive: number
  revenueCdf: number
  revenueUsd: number
  revenueNote: string
}

export const AGENCIES: Agency[] = [
  {
    id: "lsh",
    code: "LSH",
    name: "Agence de Lubumbashi",
    city: "Lubumbashi",
    lastSyncAt: "14:32",
  },
  {
    id: "kol",
    code: "KOL",
    name: "Agence de Kolwezi",
    city: "Kolwezi",
    lastSyncAt: "11:48",
  },
  {
    id: "lik",
    code: "LIK",
    name: "Agence de Likasi",
    city: "Likasi",
    lastSyncAt: "14:28",
  },
  {
    id: "kas",
    code: "KAS",
    name: "Agence de Kasumbalesa",
    city: "Kasumbalesa",
    lastSyncAt: "14:15",
  },
]

export const CURRENT_USER = {
  name: "Patrick Mwamba",
  initials: "PM",
  role: "Propriétaire de compagnie",
  company: "Katanga Express",
  email: "p.mwamba@katanga-express.cd",
}

export const DEFAULT_AGENCY_ID: AgencyId = "lsh"
export const LAST_SYNC_LABEL = "21 déc. 2026 à 14:32"

export const KPI_BY_AGENCY: Record<AgencyId, AgencyKpi> = {
  all: {
    ticketsSold: 312,
    ticketsDelta: "+9 %",
    parcelsRegistered: 142,
    parcelsDelta: "+11 %",
    busesReady: 9,
    busesTotal: 15,
    departuresTotal: 24,
    departuresReady: 4,
    departuresActive: 8,
    revenueCdf: 5180000,
    revenueUsd: 695,
    revenueNote: "Données consolidées synchronisées",
  },
  lsh: {
    ticketsSold: 148,
    ticketsDelta: "+12 %",
    parcelsRegistered: 87,
    parcelsDelta: "+8 %",
    busesReady: 5,
    busesTotal: 8,
    departuresTotal: 12,
    departuresReady: 2,
    departuresActive: 4,
    revenueCdf: 2450000,
    revenueUsd: 320,
    revenueNote: "Synchronisé à 14:32",
  },
  kol: {
    ticketsSold: 64,
    ticketsDelta: "En attente",
    parcelsRegistered: 24,
    parcelsDelta: "+4 %",
    busesReady: 2,
    busesTotal: 3,
    departuresTotal: 5,
    departuresReady: 1,
    departuresActive: 2,
    revenueCdf: 1090000,
    revenueUsd: 145,
    revenueNote: "Dernière synchro à 11:48",
  },
  lik: {
    ticketsSold: 58,
    ticketsDelta: "+6 %",
    parcelsRegistered: 18,
    parcelsDelta: "+5 %",
    busesReady: 1,
    busesTotal: 2,
    departuresTotal: 4,
    departuresReady: 1,
    departuresActive: 1,
    revenueCdf: 940000,
    revenueUsd: 125,
    revenueNote: "Synchronisé à 14:28",
  },
  kas: {
    ticketsSold: 42,
    ticketsDelta: "+3 %",
    parcelsRegistered: 13,
    parcelsDelta: "+2 %",
    busesReady: 1,
    busesTotal: 2,
    departuresTotal: 3,
    departuresReady: 0,
    departuresActive: 1,
    revenueCdf: 700000,
    revenueUsd: 105,
    revenueNote: "Synchronisé à 14:15",
  },
}

export const OPERATIONAL_ALERTS: OperationalAlert[] = [
  {
    id: "alert-dep-lsh-001",
    agencyId: "lsh",
    type: "departure_ready",
    severity: "warning",
    title: "Lubumbashi → Kolwezi",
    subtitle: "Bus plein · Départ en attente de confirmation",
    detail:
      "Le véhicule CD-8421-LS a atteint sa capacité maximale de 60 passagers enregistrés. Aucune vente supplémentaire n'est autorisée sans validation explicite. Un responsable doit confirmer le départ réel.",
    meta: "DEP-LSH-20261221-001 · 60 / 60 passagers",
    actionLabel: "Voir le départ",
    reference: "DEP-LSH-20261221-001",
    timestamp: "14:26",
  },
  {
    id: "alert-cash-lsh-01",
    agencyId: "lsh",
    type: "cash_variance",
    severity: "critical",
    title: "Écart de caisse à vérifier",
    subtitle: "Agence de Lubumbashi · CDF -15 000",
    detail:
      "Une différence de -15 000 CDF a été constatée à la vérification intermédiaire de la session de caisse du guichet 01 (Terminal LSH-G01). Le montant en USD est équilibré (écart de 0 USD). Une justification écrite est requise avant clôture.",
    meta: "CASH-LSH-G01-20261221-01 · Espèces",
    actionLabel: "Vérifier la caisse",
    reference: "CASH-LSH-G01-20261221-01",
    timestamp: "13:55",
  },
  {
    id: "alert-dep-kol-002",
    agencyId: "kol",
    type: "departure_ready",
    severity: "warning",
    title: "Kolwezi → Lubumbashi",
    subtitle: "Heure prévue atteinte · En attente de confirmation",
    detail:
      "L'heure programmée de 14:30 est atteinte avec 38 / 50 passagers enregistrés. La confirmation humaine d'un responsable est obligatoire pour faire passer le départ au statut Parti.",
    meta: "DEP-KOL-20261221-002 · 38 / 50 passagers",
    actionLabel: "Voir le départ",
    reference: "DEP-KOL-20261221-002",
    timestamp: "14:30",
  },
  {
    id: "alert-cash-lik-01",
    agencyId: "lik",
    type: "cash_variance",
    severity: "critical",
    title: "Clôture partielle en attente",
    subtitle: "Agence de Likasi · USD -5",
    detail:
      "Un écart mineur de -5 USD a été signalé lors du comptage intermédiaire de la session guichet 01. Veuillez vérifier les reçus manuels déclarés en Mobile Money.",
    meta: "CASH-LIK-G01-20261221-01 · Mobile Money",
    actionLabel: "Vérifier la caisse",
    reference: "CASH-LIK-G01-20261221-01",
    timestamp: "14:12",
  },
]

export function formatMoney(amount: number, currency: Currency): string {
  const formatted = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  })
    .format(Math.abs(amount))
    .replace(/\u202f|\u00a0/g, " ")
  const sign = amount < 0 ? "-" : ""
  return `${currency} ${sign}${formatted}`
}
