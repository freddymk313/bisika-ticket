import type { AgencyId, Currency } from "./dashboard"

export type ParcelStatus =
  | "en_attente"
  | "charge"
  | "en_transit"
  | "arrive"
  | "remis"

export type ParcelHistoryEntry = {
  status: ParcelStatus
  location: string
  agent: string
  timestamp: string
  note: string
}

export type Parcel = {
  id: string
  reference: string
  agencyId: Exclude<AgencyId, "all">
  senderName: string
  senderPhone: string
  recipientName: string
  recipientPhone: string
  destination: string
  description: string
  departureRef: string | null
  feeAmount: number
  feeCurrency: Currency
  dateLabel: string
  status: ParcelStatus
  history: ParcelHistoryEntry[]
}

export const PARCEL_STATUS_LABELS: Record<ParcelStatus, string> = {
  en_attente: "En attente",
  charge: "Chargé",
  en_transit: "En transit",
  arrive: "Arrivé",
  remis: "Remis",
}

export const PARCELS: Parcel[] = [
  {
    id: "pcl-1",
    reference: "CL-LSH-G01-000087",
    agencyId: "lsh",
    senderName: "Établissement Kalemba",
    senderPhone: "+243 99 114 2031",
    recipientName: "André Mwanza",
    recipientPhone: "+243 81 440 9912",
    destination: "Kolwezi",
    description: "Pièces détachées (carton 12 kg)",
    departureRef: "DEP-LSH-20261221-001",
    feeAmount: 25000,
    feeCurrency: "CDF",
    dateLabel: "21 déc. · 14:18",
    status: "charge",
    history: [
      {
        status: "en_attente",
        location: "Agence de Lubumbashi",
        agent: "A. Mwila",
        timestamp: "21 déc. · 13:50",
        note: "Dépôt enregistré au guichet colis.",
      },
      {
        status: "charge",
        location: "Agence de Lubumbashi",
        agent: "J. Banza",
        timestamp: "21 déc. · 14:18",
        note: "Chargé dans la soute du véhicule BUS-01.",
      },
    ],
  },
  {
    id: "pcl-2",
    reference: "CL-LSH-G01-000088",
    agencyId: "lsh",
    senderName: "Marie Kitenge",
    senderPhone: "+243 85 202 3319",
    recipientName: "Élisabeth Kunda",
    recipientPhone: "+243 97 880 1204",
    destination: "Likasi",
    description: "Plis administratif scellé",
    departureRef: "DEP-LSH-20261221-002",
    feeAmount: 5,
    feeCurrency: "USD",
    dateLabel: "21 déc. · 14:05",
    status: "en_attente",
    history: [
      {
        status: "en_attente",
        location: "Agence de Lubumbashi",
        agent: "A. Mwila",
        timestamp: "21 déc. · 14:05",
        note: "Affecté au départ DEP-LSH-20261221-002, en attente de chargement.",
      },
    ],
  },
  {
    id: "pcl-3",
    reference: "CL-LSH-G01-000084",
    agencyId: "lsh",
    senderName: "Pharmacie du Katanga",
    senderPhone: "+243 99 670 8123",
    recipientName: "Dr. Lucien Kayembe",
    recipientPhone: "+243 82 310 7788",
    destination: "Fungurume",
    description: "Colis médical isotherme (2 unités)",
    departureRef: "DEP-LSH-20261221-004",
    feeAmount: 18,
    feeCurrency: "USD",
    dateLabel: "21 déc. · 13:02",
    status: "en_transit",
    history: [
      {
        status: "en_attente",
        location: "Agence de Lubumbashi",
        agent: "M. Kabeya",
        timestamp: "21 déc. · 12:15",
        note: "Enregistré et étiqueté prioritaire.",
      },
      {
        status: "charge",
        location: "Agence de Lubumbashi",
        agent: "J. Banza",
        timestamp: "21 déc. · 12:48",
        note: "Chargé dans BUS-02.",
      },
      {
        status: "en_transit",
        location: "Corridor Lubumbashi → Fungurume",
        agent: "Système",
        timestamp: "21 déc. · 13:02",
        note: "Départ réel confirmé par le responsable d'agence.",
      },
    ],
  },
  {
    id: "pcl-4",
    reference: "CL-LSH-G01-000079",
    agencyId: "lsh",
    senderName: "David Lunda",
    senderPhone: "+243 81 552 0019",
    recipientName: "Rachelle Muteba",
    recipientPhone: "+243 99 209 4411",
    destination: "Likasi",
    description: "Sac de vêtements et effets personnels",
    departureRef: "DEP-LSH-20261221-005",
    feeAmount: 15000,
    feeCurrency: "CDF",
    dateLabel: "21 déc. · 11:40",
    status: "arrive",
    history: [
      {
        status: "en_attente",
        location: "Agence de Lubumbashi",
        agent: "A. Mwila",
        timestamp: "21 déc. · 08:40",
        note: "Dépôt enregistré au guichet.",
      },
      {
        status: "charge",
        location: "Agence de Lubumbashi",
        agent: "J. Banza",
        timestamp: "21 déc. · 09:15",
        note: "Chargé dans BUS-05.",
      },
      {
        status: "en_transit",
        location: "Route de Likasi",
        agent: "Système",
        timestamp: "21 déc. · 09:30",
        note: "Bus parti.",
      },
      {
        status: "arrive",
        location: "Agence de Likasi",
        agent: "P. Mwepu",
        timestamp: "21 déc. · 11:40",
        note: "Colis réceptionné en agence, destinataire à prévenir.",
      },
    ],
  },
  {
    id: "pcl-5",
    reference: "CL-LSH-G01-000072",
    agencyId: "lsh",
    senderName: "Samuel Kasongo",
    senderPhone: "+243 97 312 6604",
    recipientName: "Béatrice Tshiala",
    recipientPhone: "+243 84 900 1185",
    destination: "Kasumbalesa",
    description: "Carton de fournitures bureau",
    departureRef: "DEP-LSH-20261220-011",
    feeAmount: 20000,
    feeCurrency: "CDF",
    dateLabel: "21 déc. · 10:15",
    status: "remis",
    history: [
      {
        status: "arrive",
        location: "Agence de Kasumbalesa",
        agent: "D. Ngoy",
        timestamp: "21 déc. · 09:10",
        note: "Colis arrivé en bon état.",
      },
      {
        status: "remis",
        location: "Agence de Kasumbalesa",
        agent: "D. Ngoy",
        timestamp: "21 déc. · 10:15",
        note: "Remis à Béatrice Tshiala après vérification d'identité.",
      },
    ],
  },
  {
    id: "pcl-6",
    reference: "CL-KOL-G01-000041",
    agencyId: "kol",
    senderName: "Minière Express",
    senderPhone: "+243 99 811 4020",
    recipientName: "Georges Nlandu",
    recipientPhone: "+243 81 607 9022",
    destination: "Lubumbashi",
    description: "Documents techniques et échantillons",
    departureRef: "DEP-KOL-20261221-002",
    feeAmount: 10,
    feeCurrency: "USD",
    dateLabel: "21 déc. · 11:30",
    status: "charge",
    history: [
      {
        status: "en_attente",
        location: "Agence de Kolwezi",
        agent: "R. Mukendi",
        timestamp: "21 déc. · 11:05",
        note: "Dépôt enregistré hors connexion.",
      },
      {
        status: "charge",
        location: "Agence de Kolwezi",
        agent: "F. Mbuyi",
        timestamp: "21 déc. · 11:30",
        note: "Chargé dans BUS-09.",
      },
    ],
  },
  {
    id: "pcl-7",
    reference: "CL-LIK-G01-000029",
    agencyId: "lik",
    senderName: "Boutique Espoir",
    senderPhone: "+243 85 401 7782",
    recipientName: "Hélène Kazadi",
    recipientPhone: "+243 99 102 3340",
    destination: "Kolwezi",
    description: "Colis textile (3 sacs)",
    departureRef: "DEP-LIK-20261221-001",
    feeAmount: 30000,
    feeCurrency: "CDF",
    dateLabel: "21 déc. · 13:45",
    status: "en_attente",
    history: [
      {
        status: "en_attente",
        location: "Agence de Likasi",
        agent: "S. Kabila",
        timestamp: "21 déc. · 13:45",
        note: "En attente de chargement sur BUS-11.",
      },
    ],
  },
  {
    id: "pcl-8",
    reference: "CL-KAS-G01-000018",
    agencyId: "kas",
    senderName: "Transit Frontière",
    senderPhone: "+243 81 992 1400",
    recipientName: "Pierre Mbala",
    recipientPhone: "+243 99 440 2291",
    destination: "Lubumbashi",
    description: "Caisse d'outillage léger",
    departureRef: "DEP-KAS-20261221-001",
    feeAmount: 15,
    feeCurrency: "USD",
    dateLabel: "21 déc. · 13:10",
    status: "en_attente",
    history: [
      {
        status: "en_attente",
        location: "Agence de Kasumbalesa",
        agent: "D. Ngoy",
        timestamp: "21 déc. · 13:10",
        note: "Enregistré au guichet, affecté à BUS-12.",
      },
    ],
  },
]
