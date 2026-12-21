import type { AgencyId } from "./dashboard"

export type TerminalConnectionState = "online" | "offline"

export type TerminalStatusItem = {
  id: string
  code: string
  name: string
  agencyId: Exclude<AgencyId, "all">
  agencyName: string
  connectionState: TerminalConnectionState
  pendingOperations: number
  lastSyncAt: string
  appVersion: string
  printerStatus: "Connectée" | "Non détectée"
}

export const TERMINALS: TerminalStatusItem[] = [
  {
    id: "term-lsh-g01",
    code: "LSH-G01",
    name: "Terminal LSH-G01",
    agencyId: "lsh",
    agencyName: "Agence de Lubumbashi",
    connectionState: "online",
    pendingOperations: 2,
    lastSyncAt: "14:32",
    appVersion: "Android V1.0",
    printerStatus: "Connectée",
  },
  {
    id: "term-lsh-g02",
    code: "LSH-G02",
    name: "Terminal LSH-G02",
    agencyId: "lsh",
    agencyName: "Agence de Lubumbashi",
    connectionState: "online",
    pendingOperations: 0,
    lastSyncAt: "14:30",
    appVersion: "Android V1.0",
    printerStatus: "Connectée",
  },
  {
    id: "term-kol-g01",
    code: "KOL-G01",
    name: "Terminal KOL-G01",
    agencyId: "kol",
    agencyName: "Agence de Kolwezi",
    connectionState: "offline",
    pendingOperations: 5,
    lastSyncAt: "11:48",
    appVersion: "Android V1.0",
    printerStatus: "Connectée",
  },
  {
    id: "term-lik-g01",
    code: "LIK-G01",
    name: "Terminal LIK-G01",
    agencyId: "lik",
    agencyName: "Agence de Likasi",
    connectionState: "online",
    pendingOperations: 1,
    lastSyncAt: "14:28",
    appVersion: "Android V1.0",
    printerStatus: "Connectée",
  },
  {
    id: "term-kas-g01",
    code: "KAS-G01",
    name: "Terminal KAS-G01",
    agencyId: "kas",
    agencyName: "Agence de Kasumbalesa",
    connectionState: "online",
    pendingOperations: 0,
    lastSyncAt: "14:15",
    appVersion: "Android V1.0",
    printerStatus: "Non détectée",
  },
]
