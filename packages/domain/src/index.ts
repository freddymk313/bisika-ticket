export type Currency = "CDF" | "USD";
/** Montants en unités mineures (entiers), jamais de flottants. */
export type Money = { amount: number; currency: Currency };

export function totalsByCurrency(items: Money[]): Record<Currency, number> {
  const totals: Record<Currency, number> = { CDF: 0, USD: 0 };
  for (const { amount, currency } of items) {
    if (!Number.isSafeInteger(amount)) throw new Error("Montant non entier");
    totals[currency] += amount;
  }
  return totals;
}

/** Référence lisible, ex. BT-LSH-G01-000124. Le code terminal vient du serveur. */
export function ticketReference(agency: string, terminal: string, seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) throw new Error("Séquence invalide");
  return `BT-${agency}-${terminal}-${String(seq).padStart(6, "0")}`;
}

export type ReviewReason = "capacity_exceeded" | "tariff_mismatch" | "departure_closed" | "agent_disabled";

/** Une vente déjà encaissée n'est jamais refusée : elle est signalée. */
export function reviewSale(s: {
  passengers: number; alreadySold: number; capacity: number;
  unitPrice: number; serverUnitPrice: number;
  departureOpen: boolean; agentActive: boolean;
}): ReviewReason[] {
  const reasons: ReviewReason[] = [];
  if (s.alreadySold + s.passengers > s.capacity) reasons.push("capacity_exceeded");
  if (s.unitPrice !== s.serverUnitPrice) reasons.push("tariff_mismatch");
  if (!s.departureOpen) reasons.push("departure_closed");
  if (!s.agentActive) reasons.push("agent_disabled");
  return reasons;
}
