# Sprint 0 & Sprint 1 — Bisika Ticket

## Sprint 0 — Workspace hygiene

### Repository status observed

At the time this package was prepared, GitHub still reported `visibility: public` for `freddymk313/bisika-ticket`, despite the decision to make it private. Confirm the actual visibility in GitHub Settings before pushing internal technical documentation or implementation changes.

The root `package.json` used npm workspace scripts while the repository was using a pnpm lockfile. The current `pnpm-workspace.yaml` also contained an invalid placeholder value:

```yaml
allowBuilds:
  esbuild: set this to true or false
```

This package replaces that with `esbuild: true`, while leaving other build scripts unapproved until `pnpm ignored-builds` identifies what is actually needed.

### Apply the files

Copy the root `package.json` and `pnpm-workspace.yaml` from this package to the repository root. Copy `packages/database` into the existing `packages/database` directory.

Do not replace `pnpm-lock.yaml` manually. Regenerate it with `pnpm install`.

### Verification

```powershell
pnpm install
pnpm -r list --depth -1
pnpm --filter @bisika/database typecheck
pnpm --filter @bisika/contracts typecheck
pnpm --filter @bisika/domain typecheck
pnpm --filter @bisika/domain test
pnpm --filter web lint
pnpm --filter web build
```

If pnpm reports ignored build scripts, inspect:

```powershell
pnpm ignored-builds
```

Approve only packages that the actual install requires and that you trust. `allowBuilds: true` permits the package lifecycle scripts; `false` blocks them.

## Sprint 1 — Data model

### Existing contracts/domain reused

- `@bisika/contracts` already owns Zod contracts for `money`, `saleCreated`, `pushRequest`, `pushResult`, and `pullRequest`.
- `@bisika/domain` already owns `Currency`, `Money`, `totalsByCurrency`, ticket reference generation, and sale-review reasons.
- `@bisika/database` adds persistence tables only. It does not reimplement those business rules or API schemas.

### PostgreSQL entities

| Table | Responsibility |
|---|---|
| organizations | SaaS tenant / transport company |
| agencies | Company agencies and ticket offices |
| users | Organization users and roles |
| user_agencies | User access scope across agencies |
| devices | Registered installations and server-issued terminal codes |
| locations | Stations/cities |
| routes | Origin/destination route |
| route_fares | Effective-dated fare history by currency |
| vehicles | Fleet and passenger capacity |
| drivers | Driver directory |
| departures | Scheduled bus movements |
| departure_capacity_allocations | Non-overlapping passenger order ranges reserved per offline terminal |
| sales | One sale aggregate; one or more passengers |
| tickets | One ticket per passenger, with unique boarding order |
| parcels | Parcel registration and current status |
| parcel_events | Append-only parcel status history |
| payments | Sale or parcel payment with one parent only |
| cash_sessions | One row per currency within a grouped cashier shift |
| cash_movements | Auditable cash movements |
| sync_inbox | Idempotent events received from devices |
| sync_changes | Monotonic cursor for server-to-device pull |
| audit_logs | Trace of sensitive operations |

### SQLite operational mirror

SQLite contains the agency/device's cached configuration and offline operational records:
- organizations/agencies/users/devices snapshots;
- locations, routes, fares, vehicles and departures;
- capacity allocations;
- sales, tickets and payments;
- parcels and parcel events;
- cash sessions and movements;
- durable sync outbox and pull cursor.

Never store password hashes, database credentials or long-lived authentication secrets in SQLite. Use the platform secure storage for device credentials/tokens when the mobile app is implemented.

### Important invariants

1. `organization_id` is present on every central business table.
2. Tenant-scoped composite foreign keys prevent linking a record to another company's agency, user, vehicle or departure.
3. Terminal code is assigned by the server per installation; device installation ID is unique within an organization.
4. `event_id` and `(device_id, local_sequence)` are unique in the server inbox.
5. A ticket has a unique reference and a unique `(departure_id, boarding_order)`.
6. Offline terminal capacity allocations reserve disjoint boarding order ranges. The service that allocates ranges must lock the departure and verify the sum does not exceed capacity; this cross-row rule cannot be expressed by a simple CHECK constraint.
7. A sale may contain multiple tickets. Tickets are individual passenger records.
8. A parcel status change is appended to `parcel_events`; do not overwrite history.
9. Payments have exactly one parent: either a sale or a parcel.
10. Cash sessions are split per currency; expected, counted and variance amounts never combine CDF and USD. In V1, all payment lines for one sale use that sale's currency; cross-currency settlement is deferred until an exchange-rate snapshot is added to the payment contract.
11. Amounts are integers. V1 convention: CDF in whole FC, USD in cents.
12. An already printed/collected offline sale is preserved and marked `requires_review` when business state differs at sync. Do not delete it.

### Review before production

- Validate all generated SQL against a disposable Neon development branch before production.
- Add row-level security policies or enforce tenant scoping in every repository/service method before multi-tenant launch. The schema alone is not a substitute for authorization.
- Add transactional service functions for sale creation, capacity allocation, payment + cash movement, and parcel status changes.
- Decide migration ownership and backup/restore process before first production deployment.
- Decide the actual offline login policy and session expiry before Expo implementation.


## État des migrations dans cette livraison

Les deux configurations Drizzle Kit et les schémas sont fournis. Les fichiers SQL de migration ne sont volontairement pas fabriqués à la main : exécuter `pnpm db:generate:pg` et `pnpm db:generate:sqlite` dans le workspace installé afin que Drizzle génère les migrations et snapshots correspondant exactement aux schémas typés. Examiner les migrations avant application.
