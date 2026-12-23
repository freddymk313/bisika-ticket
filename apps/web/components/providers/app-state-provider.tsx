"use client"

import * as React from "react"
import {
  CURRENT_USER,
  DEFAULT_AGENCY_ID,
  type AgencyId,
  type Currency,
} from "@/lib/mock/dashboard"
import {
  DEPARTURES,
  type Departure,
  type DepartureStatus,
} from "@/lib/mock/departures"
import {
  PARCELS,
  type Parcel,
  type ParcelStatus,
} from "@/lib/mock/parcels"
import {
  SALES,
  type PaymentMethod,
  type SaleRecord,
} from "@/lib/mock/sales"
import {
  INITIAL_AGENCIES_DETAIL,
  INITIAL_COMPANY_PROFILE,
  INITIAL_ROUTES,
  INITIAL_VEHICLES,
  type AgencyDetail,
  type CompanyProfile,
  type RouteItem,
  type VehicleItem,
} from "@/lib/mock/settings"

export type UserProfile = {
  name: string
  initials: string
  role: string
  company: string
  email: string
  phone: string
}

export type CreateSaleInput = {
  departureId: string
  passengers: Array<{ fullName: string; phone?: string }>
  currency: Currency
  paymentMethod: PaymentMethod
  externalRef?: string
}

export type CreateParcelInput = {
  agencyId: Exclude<AgencyId, "all">
  senderName: string
  senderPhone: string
  recipientName: string
  recipientPhone: string
  description: string
  destination: string
  departureRef: string | null
  feeAmount: number
  feeCurrency: Currency
}

export type CreateDepartureInput = {
  agencyId: Exclude<AgencyId, "all">
  origin: string
  destination: string
  scheduledTime: string
  vehicleCode: string
  plateNumber: string
  driverName: string
  capacity: number
  fareCdf: number
  fareUsd: number
}

interface AppStateContextValue {
  selectedAgency: AgencyId
  setSelectedAgency: (agency: AgencyId) => void

  departures: Departure[]
  addDeparture: (input: CreateDepartureInput) => Departure
  updateDepartureStatus: (id: string, status: DepartureStatus) => void

  sales: SaleRecord[]
  createSale: (input: CreateSaleInput) => SaleRecord | null

  parcels: Parcel[]
  createParcel: (input: CreateParcelInput) => Parcel
  advanceParcelStatus: (
    parcelId: string,
    nextStatus: ParcelStatus,
    note: string
  ) => void

  companyProfile: CompanyProfile
  updateCompanyProfile: (profile: CompanyProfile) => void

  agencies: AgencyDetail[]
  saveAgency: (agency: AgencyDetail) => void

  routes: RouteItem[]
  saveRoute: (route: RouteItem) => void

  vehicles: VehicleItem[]
  saveVehicle: (vehicle: VehicleItem) => void

  userProfile: UserProfile
  updateUserProfile: (profile: UserProfile) => void
}

const AppStateContext = React.createContext<AppStateContextValue | null>(null)

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "BT"
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("")
}

function nowTimeLabel(): string {
  const now = new Date()
  return `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [selectedAgency, setSelectedAgency] =
    React.useState<AgencyId>(DEFAULT_AGENCY_ID)
  const [departures, setDepartures] = React.useState<Departure[]>(DEPARTURES)
  const [sales, setSales] = React.useState<SaleRecord[]>(SALES)
  const [parcels, setParcels] = React.useState<Parcel[]>(PARCELS)
  const [companyProfile, setCompanyProfile] = React.useState<CompanyProfile>(
    INITIAL_COMPANY_PROFILE
  )
  const [agencies, setAgencies] = React.useState<AgencyDetail[]>(
    INITIAL_AGENCIES_DETAIL
  )
  const [routes, setRoutes] = React.useState<RouteItem[]>(INITIAL_ROUTES)
  const [vehicles, setVehicles] = React.useState<VehicleItem[]>(INITIAL_VEHICLES)
  const [userProfile, setUserProfile] = React.useState<UserProfile>({
    ...CURRENT_USER,
    phone: "+243 99 000 4512",
  })

  const addDeparture = React.useCallback(
    (input: CreateDepartureInput): Departure => {
      const agencyCode = input.agencyId.toUpperCase()
      const seq = String(departures.length + 1).padStart(3, "0")
      const newDeparture: Departure = {
        id: `dep-${Date.now()}`,
        reference: `DEP-${agencyCode}-20261221-${seq}`,
        agencyId: input.agencyId,
        origin: input.origin,
        destination: input.destination,
        vehicleCode: input.vehicleCode,
        plateNumber: input.plateNumber,
        driverName: input.driverName,
        scheduledTime: input.scheduledTime,
        passengersCount: 0,
        capacity: input.capacity,
        parcelsCount: 0,
        status: "prevu",
        fareCdf: input.fareCdf,
        fareUsd: input.fareUsd,
        recentPassengers: [],
      }
      setDepartures((prev) => [newDeparture, ...prev])
      return newDeparture
    },
    [departures.length]
  )

  const updateDepartureStatus = React.useCallback(
    (id: string, status: DepartureStatus) => {
      setDepartures((prev) =>
        prev.map((dep) => (dep.id === id ? { ...dep, status } : dep))
      )
    },
    []
  )

  const createSale = React.useCallback(
    (input: CreateSaleInput): SaleRecord | null => {
      const target = departures.find((d) => d.id === input.departureId)
      if (!target) return null

      const agencyCode = target.agencyId.toUpperCase()
      const unitFare = input.currency === "CDF" ? target.fareCdf : target.fareUsd
      const count = input.passengers.length
      const totalAmount = unitFare * count
      const baseSeq = 125 + sales.length
      const saleRef = `VT-${agencyCode}-G01-${String(baseSeq).padStart(6, "0")}`
      const time = nowTimeLabel()

      const tickets = input.passengers.map((p, idx) => {
        const orderNumber = target.passengersCount + idx + 1
        const ticketSeq = String(baseSeq + idx).padStart(6, "0")
        return {
          id: `tkt-${Date.now()}-${idx}`,
          reference: `BT-${agencyCode}-G01-${ticketSeq}`,
          orderNumber,
          passengerName: p.fullName.trim(),
          phone: p.phone?.trim() || undefined,
        }
      })

      const newSale: SaleRecord = {
        id: `sale-${Date.now()}`,
        reference: saleRef,
        agencyId: target.agencyId,
        departureId: target.id,
        departureRef: target.reference,
        origin: target.origin,
        destination: target.destination,
        scheduledTime: target.scheduledTime,
        departureDate: "2026-12-21",
        amount: totalAmount,
        currency: input.currency,
        paymentMethod: input.paymentMethod,
        externalRef: input.externalRef?.trim() || undefined,
        agentName: userProfile.name,
        dateIso: "2026-12-21",
        dateLabel: `21 déc. 2026 · ${time}`,
        status: "payee",
        tickets,
      }

      setSales((prev) => [newSale, ...prev])
      setDepartures((prev) =>
        prev.map((dep) => {
          if (dep.id !== target.id) return dep
          const nextCount = dep.passengersCount + count
          const isNowFull = nextCount >= dep.capacity
          const nextStatus: DepartureStatus =
            isNowFull &&
            (dep.status === "prevu" || dep.status === "en_chargement")
              ? "pret_au_depart"
              : dep.status === "prevu"
                ? "en_chargement"
                : dep.status
          return {
            ...dep,
            passengersCount: nextCount,
            status: nextStatus,
            readyReason: isNowFull ? "capacity_reached" : dep.readyReason,
            recentPassengers: [
              ...tickets.map((t) => ({
                orderNumber: t.orderNumber,
                ticketRef: t.reference,
                passengerName: t.passengerName,
                phone: t.phone,
                paymentMethod: input.paymentMethod,
              })),
              ...dep.recentPassengers,
            ].slice(0, 20),
          }
        })
      )

      return newSale
    },
    [departures, sales.length, userProfile.name]
  )

  const createParcel = React.useCallback(
    (input: CreateParcelInput): Parcel => {
      const agencyCode = input.agencyId.toUpperCase()
      const agencyName =
        agencies.find((a) => a.id === input.agencyId)?.name ??
        "Agence de Lubumbashi"
      const seq = String(89 + parcels.length).padStart(6, "0")
      const time = nowTimeLabel()
      const newParcel: Parcel = {
        id: `pcl-${Date.now()}`,
        reference: `CL-${agencyCode}-G01-${seq}`,
        agencyId: input.agencyId,
        senderName: input.senderName.trim(),
        senderPhone: input.senderPhone.trim(),
        recipientName: input.recipientName.trim(),
        recipientPhone: input.recipientPhone.trim(),
        destination: input.destination,
        description: input.description.trim(),
        departureRef: input.departureRef,
        feeAmount: input.feeAmount,
        feeCurrency: input.feeCurrency,
        dateLabel: `21 déc. · ${time}`,
        status: "en_attente",
        history: [
          {
            status: "en_attente",
            location: agencyName,
            agent: userProfile.name,
            timestamp: `21 déc. · ${time}`,
            note: input.departureRef
              ? `Dépôt enregistré et affecté au départ ${input.departureRef}.`
              : "Dépôt enregistré au guichet, en attente d'affectation à un départ.",
          },
        ],
      }

      setParcels((prev) => [newParcel, ...prev])
      if (input.departureRef) {
        setDepartures((prev) =>
          prev.map((dep) =>
            dep.reference === input.departureRef
              ? { ...dep, parcelsCount: dep.parcelsCount + 1 }
              : dep
          )
        )
      }
      return newParcel
    },
    [agencies, parcels.length, userProfile.name]
  )

  const advanceParcelStatus = React.useCallback(
    (parcelId: string, nextStatus: ParcelStatus, note: string) => {
      const time = nowTimeLabel()
      setParcels((prev) =>
        prev.map((parcel) => {
          if (parcel.id !== parcelId) return parcel
          const originName =
            agencies.find((a) => a.id === parcel.agencyId)?.name ??
            "Agence d'origine"
          const location =
            nextStatus === "en_transit"
              ? `En route vers ${parcel.destination}`
              : nextStatus === "arrive" || nextStatus === "remis"
                ? `Agence de ${parcel.destination}`
                : originName
          return {
            ...parcel,
            status: nextStatus,
            history: [
              ...parcel.history,
              {
                status: nextStatus,
                location,
                agent: userProfile.name,
                timestamp: `21 déc. · ${time}`,
                note,
              },
            ],
          }
        })
      )
    },
    [agencies, userProfile.name]
  )

  const saveAgency = React.useCallback((agency: AgencyDetail) => {
    setAgencies((prev) => {
      const exists = prev.some((a) => a.id === agency.id)
      if (exists) {
        return prev.map((a) => (a.id === agency.id ? agency : a))
      }
      return [...prev, agency]
    })
  }, [])

  const saveRoute = React.useCallback((route: RouteItem) => {
    setRoutes((prev) => {
      const exists = prev.some((r) => r.id === route.id)
      if (exists) {
        return prev.map((r) => (r.id === route.id ? route : r))
      }
      return [route, ...prev]
    })
  }, [])

  const saveVehicle = React.useCallback((vehicle: VehicleItem) => {
    setVehicles((prev) => {
      const exists = prev.some((v) => v.id === vehicle.id)
      if (exists) {
        return prev.map((v) => (v.id === vehicle.id ? vehicle : v))
      }
      return [vehicle, ...prev]
    })
  }, [])

  const updateUserProfile = React.useCallback((profile: UserProfile) => {
    setUserProfile({
      ...profile,
      initials: makeInitials(profile.name),
    })
  }, [])

  const value = React.useMemo<AppStateContextValue>(
    () => ({
      selectedAgency,
      setSelectedAgency,
      departures,
      addDeparture,
      updateDepartureStatus,
      sales,
      createSale,
      parcels,
      createParcel,
      advanceParcelStatus,
      companyProfile,
      updateCompanyProfile: setCompanyProfile,
      agencies,
      saveAgency,
      routes,
      saveRoute,
      vehicles,
      saveVehicle,
      userProfile,
      updateUserProfile,
    }),
    [
      selectedAgency,
      departures,
      addDeparture,
      updateDepartureStatus,
      sales,
      createSale,
      parcels,
      createParcel,
      advanceParcelStatus,
      companyProfile,
      agencies,
      saveAgency,
      routes,
      saveRoute,
      vehicles,
      saveVehicle,
      userProfile,
      updateUserProfile,
    ]
  )

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  )
}

export function useAppState() {
  const ctx = React.useContext(AppStateContext)
  if (!ctx) {
    throw new Error("useAppState must be used within AppStateProvider.")
  }
  return ctx
}
