import type { AgencyId } from "./dashboard"

export type CompanyProfile = {
  name: string
  tagline: string
  address: string
  phone: string
  email: string
  city: string
  rccm: string
}

export type RouteItem = {
  id: string
  origin: string
  destination: string
  fareCdf: number
  fareUsd: number
  status: "Actif" | "Inactif"
}

export type VehicleItem = {
  id: string
  code: string
  plateNumber: string
  capacity: number
  driverName: string
  agencyId: Exclude<AgencyId, "all">
  status: "Disponible" | "En service" | "Maintenance"
}

export type AgencyDetail = {
  id: Exclude<AgencyId, "all">
  code: string
  name: string
  city: string
  address: string
  phone: string
  lastSyncAt: string
  status: "Active" | "Inactive"
}

export const INITIAL_COMPANY_PROFILE: CompanyProfile = {
  name: "Katanga Express",
  tagline: "Vos départs, mieux organisés.",
  address: "Avenue Lumumba n° 148, Commune de Lubumbashi",
  phone: "+243 99 000 4512",
  email: "direction@katanga-express.cd",
  city: "Lubumbashi, RDC",
  rccm: "CD/LSH/RCCM/24-B-00842",
}

export const INITIAL_AGENCIES_DETAIL: AgencyDetail[] = [
  {
    id: "lsh",
    code: "LSH",
    name: "Agence de Lubumbashi",
    city: "Lubumbashi",
    address: "Avenue Lumumba n° 148, Centre-ville",
    phone: "+243 99 101 2201",
    lastSyncAt: "14:32",
    status: "Active",
  },
  {
    id: "kol",
    code: "KOL",
    name: "Agence de Kolwezi",
    city: "Kolwezi",
    address: "Boulevard Laurent-Désiré Kabila, Dilala",
    phone: "+243 99 202 3302",
    lastSyncAt: "11:48",
    status: "Active",
  },
  {
    id: "lik",
    code: "LIK",
    name: "Agence de Likasi",
    city: "Likasi",
    address: "Avenue de la Mine, Commune de Likasi",
    phone: "+243 99 303 4403",
    lastSyncAt: "14:28",
    status: "Active",
  },
  {
    id: "kas",
    code: "KAS",
    name: "Agence de Kasumbalesa",
    city: "Kasumbalesa",
    address: "Route de la Frontière, Poste principal",
    phone: "+243 99 404 5504",
    lastSyncAt: "14:15",
    status: "Active",
  },
]

export const INITIAL_ROUTES: RouteItem[] = [
  {
    id: "rt-1",
    origin: "Lubumbashi",
    destination: "Kolwezi",
    fareCdf: 45000,
    fareUsd: 18,
    status: "Actif",
  },
  {
    id: "rt-2",
    origin: "Lubumbashi",
    destination: "Likasi",
    fareCdf: 20000,
    fareUsd: 8,
    status: "Actif",
  },
  {
    id: "rt-3",
    origin: "Lubumbashi",
    destination: "Kasumbalesa",
    fareCdf: 18000,
    fareUsd: 7,
    status: "Actif",
  },
  {
    id: "rt-4",
    origin: "Lubumbashi",
    destination: "Fungurume",
    fareCdf: 32000,
    fareUsd: 13,
    status: "Actif",
  },
  {
    id: "rt-5",
    origin: "Likasi",
    destination: "Kolwezi",
    fareCdf: 30000,
    fareUsd: 12,
    status: "Actif",
  },
  {
    id: "rt-6",
    origin: "Kolwezi",
    destination: "Lubumbashi",
    fareCdf: 45000,
    fareUsd: 18,
    status: "Actif",
  },
]

export const INITIAL_VEHICLES: VehicleItem[] = [
  {
    id: "veh-1",
    code: "BUS-01",
    plateNumber: "CD-8421-LS",
    capacity: 60,
    driverName: "Jean-Pierre Kabongo",
    agencyId: "lsh",
    status: "En service",
  },
  {
    id: "veh-2",
    code: "BUS-02",
    plateNumber: "CD-9012-LS",
    capacity: 50,
    driverName: "Hervé Mpoyi",
    agencyId: "lsh",
    status: "En service",
  },
  {
    id: "veh-3",
    code: "BUS-04",
    plateNumber: "CD-5109-LS",
    capacity: 60,
    driverName: "Alain Mutombo",
    agencyId: "lsh",
    status: "Disponible",
  },
  {
    id: "veh-4",
    code: "BUS-05",
    plateNumber: "CD-6642-LS",
    capacity: 60,
    driverName: "Dieudonné Kalenga",
    agencyId: "lsh",
    status: "Disponible",
  },
  {
    id: "veh-5",
    code: "BUS-07",
    plateNumber: "CD-3390-LS",
    capacity: 45,
    driverName: "Cédric Ntambwe",
    agencyId: "lsh",
    status: "Maintenance",
  },
  {
    id: "veh-6",
    code: "BUS-09",
    plateNumber: "CD-7204-KZ",
    capacity: 50,
    driverName: "Fabrice Mbuyi",
    agencyId: "kol",
    status: "En service",
  },
  {
    id: "veh-7",
    code: "BUS-11",
    plateNumber: "CD-4187-LK",
    capacity: 45,
    driverName: "Patient Mwepu",
    agencyId: "lik",
    status: "Disponible",
  },
  {
    id: "veh-8",
    code: "BUS-12",
    plateNumber: "CD-1940-KB",
    capacity: 45,
    driverName: "Didier Ngoy",
    agencyId: "kas",
    status: "Disponible",
  },
]
