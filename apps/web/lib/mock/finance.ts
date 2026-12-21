import type { AgencyId } from "./dashboard"

export type DailyCurrencySeriesPoint = {
  day: string
  billets: number
  colis: number
}

export type AgencyFinanceSummary = {
  sessionRef: string
  ticketsRevenueCdf: number
  ticketsRevenueUsd: number
  parcelsRevenueCdf: number
  parcelsRevenueUsd: number
  varianceCdf: number
  varianceUsd: number
  varianceNote: string | null
  seriesCdf: DailyCurrencySeriesPoint[]
  seriesUsd: DailyCurrencySeriesPoint[]
}

export const FINANCE_BY_AGENCY: Record<AgencyId, AgencyFinanceSummary> = {
  all: {
    sessionRef: "Toutes les sessions",
    ticketsRevenueCdf: 4320000,
    ticketsRevenueUsd: 545,
    parcelsRevenueCdf: 860000,
    parcelsRevenueUsd: 150,
    varianceCdf: -15000,
    varianceUsd: -5,
    varianceNote: "2 écarts mineurs à justifier (Lubumbashi et Likasi).",
    seriesCdf: [
      { day: "Lun", billets: 3650000, colis: 620000 },
      { day: "Mar", billets: 3920000, colis: 710000 },
      { day: "Mer", billets: 4180000, colis: 745000 },
      { day: "Jeu", billets: 3780000, colis: 690000 },
      { day: "Ven", billets: 4610000, colis: 910000 },
      { day: "Sam", billets: 4950000, colis: 980000 },
      { day: "Dim", billets: 4320000, colis: 860000 },
    ],
    seriesUsd: [
      { day: "Lun", billets: 410, colis: 110 },
      { day: "Mar", billets: 465, colis: 125 },
      { day: "Mer", billets: 505, colis: 130 },
      { day: "Jeu", billets: 440, colis: 118 },
      { day: "Ven", billets: 615, colis: 170 },
      { day: "Sam", billets: 640, colis: 185 },
      { day: "Dim", billets: 545, colis: 150 },
    ],
  },
  lsh: {
    sessionRef: "CASH-LSH-G01-20261221-01",
    ticketsRevenueCdf: 2040000,
    ticketsRevenueUsd: 245,
    parcelsRevenueCdf: 410000,
    parcelsRevenueUsd: 75,
    varianceCdf: -15000,
    varianceUsd: 0,
    varianceNote: "Écart CDF constaté au comptage intermédiaire (Espèces).",
    seriesCdf: [
      { day: "Lun", billets: 1680000, colis: 290000 },
      { day: "Mar", billets: 1840000, colis: 340000 },
      { day: "Mer", billets: 1960000, colis: 355000 },
      { day: "Jeu", billets: 1750000, colis: 315000 },
      { day: "Ven", billets: 2210000, colis: 445000 },
      { day: "Sam", billets: 2390000, colis: 470000 },
      { day: "Dim", billets: 2040000, colis: 410000 },
    ],
    seriesUsd: [
      { day: "Lun", billets: 190, colis: 52 },
      { day: "Mar", billets: 215, colis: 60 },
      { day: "Mer", billets: 230, colis: 65 },
      { day: "Jeu", billets: 205, colis: 58 },
      { day: "Ven", billets: 280, colis: 85 },
      { day: "Sam", billets: 300, colis: 92 },
      { day: "Dim", billets: 245, colis: 75 },
    ],
  },
  kol: {
    sessionRef: "CASH-KOL-G01-20261221-01",
    ticketsRevenueCdf: 910000,
    ticketsRevenueUsd: 115,
    parcelsRevenueCdf: 180000,
    parcelsRevenueUsd: 30,
    varianceCdf: 0,
    varianceUsd: 0,
    varianceNote: null,
    seriesCdf: [
      { day: "Lun", billets: 790000, colis: 140000 },
      { day: "Mar", billets: 830000, colis: 155000 },
      { day: "Mer", billets: 880000, colis: 165000 },
      { day: "Jeu", billets: 810000, colis: 150000 },
      { day: "Ven", billets: 980000, colis: 195000 },
      { day: "Sam", billets: 1050000, colis: 210000 },
      { day: "Dim", billets: 910000, colis: 180000 },
    ],
    seriesUsd: [
      { day: "Lun", billets: 90, colis: 22 },
      { day: "Mar", billets: 100, colis: 26 },
      { day: "Mer", billets: 108, colis: 28 },
      { day: "Jeu", billets: 95, colis: 24 },
      { day: "Ven", billets: 132, colis: 36 },
      { day: "Sam", billets: 140, colis: 40 },
      { day: "Dim", billets: 115, colis: 30 },
    ],
  },
  lik: {
    sessionRef: "CASH-LIK-G01-20261221-01",
    ticketsRevenueCdf: 785000,
    ticketsRevenueUsd: 100,
    parcelsRevenueCdf: 155000,
    parcelsRevenueUsd: 25,
    varianceCdf: 0,
    varianceUsd: -5,
    varianceNote: "Écart USD de -5 à vérifier sur les déclarations Mobile Money.",
    seriesCdf: [
      { day: "Lun", billets: 690000, colis: 110000 },
      { day: "Mar", billets: 730000, colis: 120000 },
      { day: "Mer", billets: 760000, colis: 130000 },
      { day: "Jeu", billets: 710000, colis: 125000 },
      { day: "Ven", billets: 840000, colis: 165000 },
      { day: "Sam", billets: 890000, colis: 180000 },
      { day: "Dim", billets: 785000, colis: 155000 },
    ],
    seriesUsd: [
      { day: "Lun", billets: 75, colis: 18 },
      { day: "Mar", billets: 82, colis: 20 },
      { day: "Mer", billets: 92, colis: 21 },
      { day: "Jeu", billets: 80, colis: 19 },
      { day: "Ven", billets: 110, colis: 28 },
      { day: "Sam", billets: 115, colis: 30 },
      { day: "Dim", billets: 100, colis: 25 },
    ],
  },
  kas: {
    sessionRef: "CASH-KAS-G01-20261221-01",
    ticketsRevenueCdf: 585000,
    ticketsRevenueUsd: 85,
    parcelsRevenueCdf: 115000,
    parcelsRevenueUsd: 20,
    varianceCdf: 0,
    varianceUsd: 0,
    varianceNote: null,
    seriesCdf: [
      { day: "Lun", billets: 490000, colis: 80000 },
      { day: "Mar", billets: 520000, colis: 95000 },
      { day: "Mer", billets: 580000, colis: 95000 },
      { day: "Jeu", billets: 510000, colis: 100000 },
      { day: "Ven", billets: 580000, colis: 105000 },
      { day: "Sam", billets: 620000, colis: 120000 },
      { day: "Dim", billets: 585000, colis: 115000 },
    ],
    seriesUsd: [
      { day: "Lun", billets: 55, colis: 18 },
      { day: "Mar", billets: 68, colis: 19 },
      { day: "Mer", billets: 75, colis: 16 },
      { day: "Jeu", billets: 60, colis: 17 },
      { day: "Ven", billets: 93, colis: 21 },
      { day: "Sam", billets: 85, colis: 23 },
      { day: "Dim", billets: 85, colis: 20 },
    ],
  },
}
