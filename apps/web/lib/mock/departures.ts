import type { AgencyId } from "./dashboard"

export type DepartureStatus =
  | "prevu"
  | "en_chargement"
  | "pret_au_depart"
  | "parti"
  | "arrive"

export type RegisteredPassenger = {
  orderNumber: number
  ticketRef: string
  passengerName: string
  phone?: string
  paymentMethod: "Espèces" | "Mobile Money"
}

export type Departure = {
  id: string
  reference: string
  agencyId: Exclude<AgencyId, "all">
  origin: string
  destination: string
  vehicleCode: string
  plateNumber: string
  driverName: string
  scheduledTime: string
  passengersCount: number
  capacity: number
  parcelsCount: number
  status: DepartureStatus
  readyReason?: "capacity_reached" | "time_reached"
  fareCdf: number
  fareUsd: number
  recentPassengers: RegisteredPassenger[]
}

export const DEPARTURE_STATUS_LABELS: Record<DepartureStatus, string> = {
  prevu: "Prévu",
  en_chargement: "En chargement",
  pret_au_depart: "Prêt au départ",
  parti: "Parti",
  arrive: "Arrivé",
}

export const DEPARTURES: Departure[] = [
  {
    id: "dep-1",
    reference: "DEP-LSH-20261221-001",
    agencyId: "lsh",
    origin: "Lubumbashi",
    destination: "Kolwezi",
    vehicleCode: "BUS-01",
    plateNumber: "CD-8421-LS",
    driverName: "Jean-Pierre Kabongo",
    scheduledTime: "15:30",
    passengersCount: 60,
    capacity: 60,
    parcelsCount: 14,
    status: "pret_au_depart",
    readyReason: "capacity_reached",
    fareCdf: 45000,
    fareUsd: 18,
    recentPassengers: [
      {
        orderNumber: 58,
        ticketRef: "BT-LSH-G01-000122",
        passengerName: "Benoît Kasongo",
        phone: "+243 99 412 8830",
        paymentMethod: "Espèces",
      },
      {
        orderNumber: 59,
        ticketRef: "BT-LSH-G01-000123",
        passengerName: "Chantal Ilunga",
        phone: "+243 81 904 1120",
        paymentMethod: "Mobile Money",
      },
      {
        orderNumber: 60,
        ticketRef: "BT-LSH-G01-000124",
        passengerName: "Emmanuel Tshisekedi",
        paymentMethod: "Espèces",
      },
    ],
  },
  {
    id: "dep-2",
    reference: "DEP-LSH-20261221-002",
    agencyId: "lsh",
    origin: "Lubumbashi",
    destination: "Likasi",
    vehicleCode: "BUS-04",
    plateNumber: "CD-5109-LS",
    driverName: "Alain Mutombo",
    scheduledTime: "16:00",
    passengersCount: 51,
    capacity: 60,
    parcelsCount: 9,
    status: "en_chargement",
    fareCdf: 20000,
    fareUsd: 8,
    recentPassengers: [
      {
        orderNumber: 40,
        ticketRef: "BT-LSH-G01-000119",
        passengerName: "Nadine Mulenga",
        phone: "+243 97 220 4412",
        paymentMethod: "Espèces",
      },
      {
        orderNumber: 41,
        ticketRef: "BT-LSH-G02-000064",
        passengerName: "Pascal Kalala",
        paymentMethod: "Espèces",
      },
      {
        orderNumber: 42,
        ticketRef: "BT-LSH-G01-000120",
        passengerName: "Grâce Mwanza",
        phone: "+243 85 110 9034",
        paymentMethod: "Mobile Money",
      },
    ],
  },
  {
    id: "dep-3",
    reference: "DEP-LSH-20261221-003",
    agencyId: "lsh",
    origin: "Lubumbashi",
    destination: "Kasumbalesa",
    vehicleCode: "BUS-07",
    plateNumber: "CD-3390-LS",
    driverName: "Cédric Ntambwe",
    scheduledTime: "17:00",
    passengersCount: 27,
    capacity: 45,
    parcelsCount: 6,
    status: "prevu",
    fareCdf: 18000,
    fareUsd: 7,
    recentPassengers: [
      {
        orderNumber: 18,
        ticketRef: "BT-LSH-G01-000117",
        passengerName: "Mireille Kyungu",
        phone: "+243 99 778 2104",
        paymentMethod: "Espèces",
      },
      {
        orderNumber: 19,
        ticketRef: "BT-LSH-G01-000118",
        passengerName: "Serge Lukusa",
        paymentMethod: "Espèces",
      },
    ],
  },
  {
    id: "dep-4",
    reference: "DEP-LSH-20261221-004",
    agencyId: "lsh",
    origin: "Lubumbashi",
    destination: "Fungurume",
    vehicleCode: "BUS-02",
    plateNumber: "CD-9012-LS",
    driverName: "Hervé Mpoyi",
    scheduledTime: "13:00",
    passengersCount: 48,
    capacity: 50,
    parcelsCount: 11,
    status: "parti",
    fareCdf: 32000,
    fareUsd: 13,
    recentPassengers: [
      {
        orderNumber: 47,
        ticketRef: "BT-LSH-G01-000098",
        passengerName: "Clarisse Kanku",
        paymentMethod: "Espèces",
      },
      {
        orderNumber: 48,
        ticketRef: "BT-LSH-G01-000099",
        passengerName: "Joël Banza",
        phone: "+243 82 553 6671",
        paymentMethod: "Mobile Money",
      },
    ],
  },
  {
    id: "dep-5",
    reference: "DEP-LSH-20261221-005",
    agencyId: "lsh",
    origin: "Lubumbashi",
    destination: "Likasi",
    vehicleCode: "BUS-05",
    plateNumber: "CD-6642-LS",
    driverName: "Dieudonné Kalenga",
    scheduledTime: "09:30",
    passengersCount: 55,
    capacity: 60,
    parcelsCount: 8,
    status: "arrive",
    fareCdf: 20000,
    fareUsd: 8,
    recentPassengers: [
      {
        orderNumber: 54,
        ticketRef: "BT-LSH-G01-000044",
        passengerName: "Thérèse Kazadi",
        paymentMethod: "Espèces",
      },
      {
        orderNumber: 55,
        ticketRef: "BT-LSH-G01-000045",
        passengerName: "Olivier Kibwe",
        paymentMethod: "Espèces",
      },
    ],
  },
  {
    id: "dep-6",
    reference: "DEP-KOL-20261221-002",
    agencyId: "kol",
    origin: "Kolwezi",
    destination: "Lubumbashi",
    vehicleCode: "BUS-09",
    plateNumber: "CD-7204-KZ",
    driverName: "Fabrice Mbuyi",
    scheduledTime: "14:30",
    passengersCount: 38,
    capacity: 50,
    parcelsCount: 7,
    status: "pret_au_depart",
    readyReason: "time_reached",
    fareCdf: 45000,
    fareUsd: 18,
    recentPassengers: [
      {
        orderNumber: 37,
        ticketRef: "BT-KOL-G01-000081",
        passengerName: "Rose Mukendi",
        phone: "+243 99 301 5542",
        paymentMethod: "Espèces",
      },
      {
        orderNumber: 38,
        ticketRef: "BT-KOL-G01-000082",
        passengerName: "Yannick Numbi",
        paymentMethod: "Mobile Money",
      },
    ],
  },
  {
    id: "dep-7",
    reference: "DEP-LIK-20261221-001",
    agencyId: "lik",
    origin: "Likasi",
    destination: "Kolwezi",
    vehicleCode: "BUS-11",
    plateNumber: "CD-4187-LK",
    driverName: "Patient Mwepu",
    scheduledTime: "15:40",
    passengersCount: 28,
    capacity: 45,
    parcelsCount: 5,
    status: "en_chargement",
    fareCdf: 30000,
    fareUsd: 12,
    recentPassengers: [
      {
        orderNumber: 27,
        ticketRef: "BT-LIK-G01-000051",
        passengerName: "Sandrine Kabila",
        paymentMethod: "Espèces",
      },
      {
        orderNumber: 28,
        ticketRef: "BT-LIK-G01-000052",
        passengerName: "Félix Katumba",
        paymentMethod: "Espèces",
      },
    ],
  },
  {
    id: "dep-8",
    reference: "DEP-KAS-20261221-001",
    agencyId: "kas",
    origin: "Kasumbalesa",
    destination: "Lubumbashi",
    vehicleCode: "BUS-12",
    plateNumber: "CD-1940-KB",
    driverName: "Didier Ngoy",
    scheduledTime: "16:30",
    passengersCount: 15,
    capacity: 45,
    parcelsCount: 4,
    status: "prevu",
    fareCdf: 18000,
    fareUsd: 7,
    recentPassengers: [
      {
        orderNumber: 15,
        ticketRef: "BT-KAS-G01-000033",
        passengerName: "Sylvie Mulumba",
        paymentMethod: "Espèces",
      },
    ],
  },
]
