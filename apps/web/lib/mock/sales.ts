import type { AgencyId, Currency } from "./dashboard"

export type PaymentMethod = "Espèces" | "Mobile Money"
export type SaleStatus = "payee" | "annulee"

export type SaleTicket = {
  id: string
  reference: string
  orderNumber: number
  passengerName: string
  phone?: string
}

export type SaleRecord = {
  id: string
  reference: string
  agencyId: Exclude<AgencyId, "all">
  departureId: string
  departureRef: string
  origin: string
  destination: string
  scheduledTime: string
  departureDate: string
  amount: number
  currency: Currency
  paymentMethod: PaymentMethod
  externalRef?: string
  agentName: string
  dateIso: string
  dateLabel: string
  status: SaleStatus
  tickets: SaleTicket[]
}

export const SALE_STATUS_LABELS: Record<SaleStatus, string> = {
  payee: "Payée",
  annulee: "Annulée",
}

export const SALES: SaleRecord[] = [
  {
    id: "sale-1",
    reference: "VT-LSH-G01-000124",
    agencyId: "lsh",
    departureId: "dep-1",
    departureRef: "DEP-LSH-20261221-001",
    origin: "Lubumbashi",
    destination: "Kolwezi",
    scheduledTime: "15:30",
    departureDate: "2026-12-21",
    amount: 45000,
    currency: "CDF",
    paymentMethod: "Espèces",
    agentName: "A. Mwila",
    dateIso: "2026-12-21",
    dateLabel: "21 déc. 2026 · 14:22",
    status: "payee",
    tickets: [
      {
        id: "tkt-1",
        reference: "BT-LSH-G01-000124",
        orderNumber: 60,
        passengerName: "Emmanuel Tshisekedi",
      },
    ],
  },
  {
    id: "sale-2",
    reference: "VT-LSH-G01-000123",
    agencyId: "lsh",
    departureId: "dep-1",
    departureRef: "DEP-LSH-20261221-001",
    origin: "Lubumbashi",
    destination: "Kolwezi",
    scheduledTime: "15:30",
    departureDate: "2026-12-21",
    amount: 36,
    currency: "USD",
    paymentMethod: "Mobile Money",
    externalRef: "MM-20261221-8812",
    agentName: "A. Mwila",
    dateIso: "2026-12-21",
    dateLabel: "21 déc. 2026 · 14:08",
    status: "payee",
    tickets: [
      {
        id: "tkt-2",
        reference: "BT-LSH-G01-000122",
        orderNumber: 58,
        passengerName: "Benoît Kasongo",
        phone: "+243 99 412 8830",
      },
      {
        id: "tkt-3",
        reference: "BT-LSH-G01-000123",
        orderNumber: 59,
        passengerName: "Chantal Ilunga",
        phone: "+243 81 904 1120",
      },
    ],
  },
  {
    id: "sale-3",
    reference: "VT-LSH-G01-000120",
    agencyId: "lsh",
    departureId: "dep-2",
    departureRef: "DEP-LSH-20261221-002",
    origin: "Lubumbashi",
    destination: "Likasi",
    scheduledTime: "16:00",
    departureDate: "2026-12-21",
    amount: 60000,
    currency: "CDF",
    paymentMethod: "Mobile Money",
    externalRef: "MM-20261221-7741",
    agentName: "M. Kabeya",
    dateIso: "2026-12-21",
    dateLabel: "21 déc. 2026 · 13:45",
    status: "payee",
    tickets: [
      {
        id: "tkt-4",
        reference: "BT-LSH-G01-000119",
        orderNumber: 40,
        passengerName: "Nadine Mulenga",
        phone: "+243 97 220 4412",
      },
      {
        id: "tkt-5",
        reference: "BT-LSH-G02-000064",
        orderNumber: 41,
        passengerName: "Pascal Kalala",
      },
      {
        id: "tkt-6",
        reference: "BT-LSH-G01-000120",
        orderNumber: 42,
        passengerName: "Grâce Mwanza",
        phone: "+243 85 110 9034",
      },
    ],
  },
  {
    id: "sale-4",
    reference: "VT-LSH-G01-000118",
    agencyId: "lsh",
    departureId: "dep-3",
    departureRef: "DEP-LSH-20261221-003",
    origin: "Lubumbashi",
    destination: "Kasumbalesa",
    scheduledTime: "17:00",
    departureDate: "2026-12-21",
    amount: 36000,
    currency: "CDF",
    paymentMethod: "Espèces",
    agentName: "A. Mwila",
    dateIso: "2026-12-21",
    dateLabel: "21 déc. 2026 · 13:12",
    status: "payee",
    tickets: [
      {
        id: "tkt-7",
        reference: "BT-LSH-G01-000117",
        orderNumber: 18,
        passengerName: "Mireille Kyungu",
        phone: "+243 99 778 2104",
      },
      {
        id: "tkt-8",
        reference: "BT-LSH-G01-000118",
        orderNumber: 19,
        passengerName: "Serge Lukusa",
      },
    ],
  },
  {
    id: "sale-5",
    reference: "VT-LSH-G01-000099",
    agencyId: "lsh",
    departureId: "dep-4",
    departureRef: "DEP-LSH-20261221-004",
    origin: "Lubumbashi",
    destination: "Fungurume",
    scheduledTime: "13:00",
    departureDate: "2026-12-21",
    amount: 26,
    currency: "USD",
    paymentMethod: "Mobile Money",
    externalRef: "MM-20261221-6502",
    agentName: "J. Banza",
    dateIso: "2026-12-21",
    dateLabel: "21 déc. 2026 · 12:30",
    status: "payee",
    tickets: [
      {
        id: "tkt-9",
        reference: "BT-LSH-G01-000098",
        orderNumber: 47,
        passengerName: "Clarisse Kanku",
      },
      {
        id: "tkt-10",
        reference: "BT-LSH-G01-000099",
        orderNumber: 48,
        passengerName: "Joël Banza",
        phone: "+243 82 553 6671",
      },
    ],
  },
  {
    id: "sale-6",
    reference: "VT-KOL-G01-000082",
    agencyId: "kol",
    departureId: "dep-6",
    departureRef: "DEP-KOL-20261221-002",
    origin: "Kolwezi",
    destination: "Lubumbashi",
    scheduledTime: "14:30",
    departureDate: "2026-12-21",
    amount: 90000,
    currency: "CDF",
    paymentMethod: "Espèces",
    agentName: "R. Mukendi",
    dateIso: "2026-12-21",
    dateLabel: "21 déc. 2026 · 11:35",
    status: "payee",
    tickets: [
      {
        id: "tkt-11",
        reference: "BT-KOL-G01-000081",
        orderNumber: 37,
        passengerName: "Rose Mukendi",
        phone: "+243 99 301 5542",
      },
      {
        id: "tkt-12",
        reference: "BT-KOL-G01-000082",
        orderNumber: 38,
        passengerName: "Yannick Numbi",
      },
    ],
  },
  {
    id: "sale-7",
    reference: "VT-LIK-G01-000052",
    agencyId: "lik",
    departureId: "dep-7",
    departureRef: "DEP-LIK-20261221-001",
    origin: "Likasi",
    destination: "Kolwezi",
    scheduledTime: "15:40",
    departureDate: "2026-12-21",
    amount: 60000,
    currency: "CDF",
    paymentMethod: "Espèces",
    agentName: "S. Kabila",
    dateIso: "2026-12-21",
    dateLabel: "21 déc. 2026 · 12:10",
    status: "payee",
    tickets: [
      {
        id: "tkt-13",
        reference: "BT-LIK-G01-000051",
        orderNumber: 27,
        passengerName: "Sandrine Kabila",
      },
      {
        id: "tkt-14",
        reference: "BT-LIK-G01-000052",
        orderNumber: 28,
        passengerName: "Félix Katumba",
      },
    ],
  },
  {
    id: "sale-8",
    reference: "VT-KAS-G01-000033",
    agencyId: "kas",
    departureId: "dep-8",
    departureRef: "DEP-KAS-20261221-001",
    origin: "Kasumbalesa",
    destination: "Lubumbashi",
    scheduledTime: "16:30",
    departureDate: "2026-12-21",
    amount: 7,
    currency: "USD",
    paymentMethod: "Espèces",
    agentName: "D. Ngoy",
    dateIso: "2026-12-21",
    dateLabel: "21 déc. 2026 · 11:05",
    status: "payee",
    tickets: [
      {
        id: "tkt-15",
        reference: "BT-KAS-G01-000033",
        orderNumber: 15,
        passengerName: "Sylvie Mulumba",
      },
    ],
  },
  {
    id: "sale-9",
    reference: "VT-LSH-G01-000045",
    agencyId: "lsh",
    departureId: "dep-5",
    departureRef: "DEP-LSH-20261221-005",
    origin: "Lubumbashi",
    destination: "Likasi",
    scheduledTime: "09:30",
    departureDate: "2026-12-20",
    amount: 40000,
    currency: "CDF",
    paymentMethod: "Espèces",
    agentName: "A. Mwila",
    dateIso: "2026-12-20",
    dateLabel: "20 déc. 2026 · 09:05",
    status: "payee",
    tickets: [
      {
        id: "tkt-16",
        reference: "BT-LSH-G01-000044",
        orderNumber: 54,
        passengerName: "Thérèse Kazadi",
      },
      {
        id: "tkt-17",
        reference: "BT-LSH-G01-000045",
        orderNumber: 55,
        passengerName: "Olivier Kibwe",
      },
    ],
  },
  {
    id: "sale-10",
    reference: "VT-LSH-G01-000041",
    agencyId: "lsh",
    departureId: "dep-5",
    departureRef: "DEP-LSH-20261221-005",
    origin: "Lubumbashi",
    destination: "Likasi",
    scheduledTime: "09:30",
    departureDate: "2026-12-20",
    amount: 20000,
    currency: "CDF",
    paymentMethod: "Espèces",
    agentName: "M. Kabeya",
    dateIso: "2026-12-20",
    dateLabel: "20 déc. 2026 · 08:40",
    status: "annulee",
    tickets: [
      {
        id: "tkt-18",
        reference: "BT-LSH-G01-000041",
        orderNumber: 51,
        passengerName: "Joseph Kunda",
      },
    ],
  },
]
