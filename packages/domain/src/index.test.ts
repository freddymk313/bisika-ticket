import { expect, test } from "vitest";
import { reviewSale, ticketReference, totalsByCurrency } from "./index";

test("CDF et USD restent séparés", () => {
  expect(totalsByCurrency([{ amount: 500, currency: "CDF" }, { amount: 10, currency: "USD" }]))
    .toEqual({ CDF: 500, USD: 10 });
});
test("référence billet", () => {
  expect(ticketReference("LSH", "G01", 124)).toBe("BT-LSH-G01-000124");
});
test("surcapacité signalée", () => {
  expect(reviewSale({ passengers: 2, alreadySold: 49, capacity: 50, unitPrice: 1, serverUnitPrice: 1,
    departureOpen: true, agentActive: true })).toEqual(["capacity_exceeded"]);
});
