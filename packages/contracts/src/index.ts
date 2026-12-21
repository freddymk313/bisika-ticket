import { z } from "zod";

export const money = z.object({
  amount: z.number().int().nonnegative(),
  currency: z.enum(["CDF", "USD"]),
});

export const saleCreated = z.object({
  type: z.literal("sale.created"),
  eventId: z.string().uuid(),       // clé d'idempotence
  sequence: z.number().int().positive(),
  occurredAt: z.string().datetime({ offset: true }),
  sale: z.object({
    id: z.string().uuid(),
    departureId: z.string().uuid(),
    unitPrice: money,
    tickets: z.array(z.object({
      id: z.string().uuid(),
      reference: z.string(),
      passengerName: z.string().trim().min(1),
      phone: z.string().optional(),
    })).min(1),
    payments: z.array(money.extend({
      method: z.enum(["cash", "mobile_money", "other"]),
      externalRef: z.string().optional(),
    })).min(1),
  }),
});

// L'organisation, l'agence et l'agent viennent du jeton, jamais du corps.
export const pushRequest = z.object({ events: z.array(saleCreated).min(1).max(50) });
export const pushResult = z.object({
  eventId: z.string().uuid(),
  status: z.enum(["accepted", "requires_review", "quarantined", "rejected"]),
  reasons: z.array(z.string()),
});
export const pullRequest = z.object({ cursor: z.string().nullable() });
export type SaleCreated = z.infer<typeof saleCreated>;
