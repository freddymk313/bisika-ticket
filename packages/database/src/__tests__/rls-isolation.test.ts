import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { drizzle } from "drizzle-orm/pglite";
import { eq, sql } from "drizzle-orm";
import * as schema from "../schema/postgres/index";
import * as relations from "../schema/postgres/relations";
import {
  lookupLoginUserByOrgAndEmail,
  lookupPlatformAdminByEmail,
  resolveAuthSessionByTokenHash,
  resolvePasswordResetTokenByHash,
  resolvePlatformSessionByTokenHash,
  verifyRuntimeRoleSafety,
  withPlatformAdminTx,
  withTenantTx,
} from "../tenant";
import {
  MissingPlatformContextError,
  MissingTenantContextError,
  UnsafeDatabaseRoleError,
} from "../errors";

const MIGRATIONS_DIR = resolve(import.meta.dirname, "../../migrations/postgres");

const fullSchema = { ...schema, ...relations };

// Deterministic UUIDs for Organization A & Organization B
const ORG_A = "10000000-0000-4000-8000-000000000001";
const ORG_B = "20000000-0000-4000-8000-000000000002";

const AGENCY_A = "11000000-0000-4000-8000-000000000001";
const AGENCY_B = "21000000-0000-4000-8000-000000000002";

const USER_A = "12000000-0000-4000-8000-000000000001";
const USER_B = "22000000-0000-4000-8000-000000000002";

const DEVICE_A = "13000000-0000-4000-8000-000000000001";
const DEVICE_A2 = "13000000-0000-4000-8000-000000000002";
const DEVICE_B = "23000000-0000-4000-8000-000000000002";

const LOC_A_ORIG = "14000000-0000-4000-8000-000000000001";
const LOC_A_DEST = "14000000-0000-4000-8000-000000000002";
const LOC_B_ORIG = "24000000-0000-4000-8000-000000000001";
const LOC_B_DEST = "24000000-0000-4000-8000-000000000002";

const ROUTE_A = "15000000-0000-4000-8000-000000000001";
const ROUTE_B = "25000000-0000-4000-8000-000000000002";

const VEHICLE_A = "16000000-0000-4000-8000-000000000001";
const VEHICLE_B = "26000000-0000-4000-8000-000000000002";

const DEP_A = "17000000-0000-4000-8000-000000000001";
const DEP_B = "27000000-0000-4000-8000-000000000002";

const SALE_A = "18000000-0000-4000-8000-000000000001";
const SALE_B = "28000000-0000-4000-8000-000000000002";

const TICKET_A = "19000000-0000-4000-8000-000000000001";
const PARCEL_A = "1a000000-0000-4000-8000-000000000001";
const CASH_A = "1b000000-0000-4000-8000-000000000001";
const CASH_B = "2b000000-0000-4000-8000-000000000002";
const PAY_A = "1c000000-0000-4000-8000-000000000001";
const PAY_B = "2c000000-0000-4000-8000-000000000002";
const MOV_A = "1d000000-0000-4000-8000-000000000001";

const PLATFORM_ADMIN_ID = "90000000-0000-4000-8000-000000000001";
const VALID_SESSION_TOKEN_HASH_A = "a".repeat(64);
const REVOKED_SESSION_TOKEN_HASH_A = "b".repeat(64);
const VALID_PLATFORM_TOKEN_HASH = "c".repeat(64);
const VALID_RESET_TOKEN_HASH_A = "d".repeat(64);
const USED_RESET_TOKEN_HASH_A = "e".repeat(64);
const EXPIRED_RESET_TOKEN_HASH_A = "f".repeat(64);

function splitDrizzleStatements(filePath: string): string[] {
  const raw = readFileSync(filePath, "utf8");
  return raw
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

describe("PostgreSQL RLS, multi-tenant isolation, constraints & pooling safety", () => {
  let pg: PGlite;
  let db: ReturnType<typeof drizzle<typeof fullSchema>>;

  beforeAll(async () => {
    pg = new PGlite({ extensions: { btree_gist } });
    await pg.waitReady;

    // 1. Execute generated migrations verbatim as migration owner (postgres).
    const m0 = splitDrizzleStatements(resolve(MIGRATIONS_DIR, "0000_ordinary_shooting_star.sql"));
    for (const stmt of m0) {
      await pg.exec(stmt);
    }
    const m1 = splitDrizzleStatements(resolve(MIGRATIONS_DIR, "0001_rls_and_security.sql"));
    for (const stmt of m1) {
      await pg.exec(stmt);
    }
    const m2 = splitDrizzleStatements(resolve(MIGRATIONS_DIR, "0002_password_reset_lookup.sql"));
    for (const stmt of m2) {
      await pg.exec(stmt);
    }

    db = drizzle(pg, { schema: fullSchema });

    // Confirm superuser role fails runtime safety check BEFORE switching role.
    await expect(verifyRuntimeRoleSafety(db)).rejects.toThrow(UnsafeDatabaseRoleError);

    // 2. Seed two completely isolated companies + a platform admin (as migration owner).
    await pg.exec(`
      INSERT INTO organizations (id, slug, legal_name, display_name, status) VALUES
        ('${ORG_A}', 'katanga-express', 'Katanga Express SARL', 'Katanga Express', 'active'),
        ('${ORG_B}', 'lualaba-trans', 'Lualaba Trans SARL', 'Lualaba Trans', 'active');

      INSERT INTO platform_admins (id, email, full_name, password_hash, role, status) VALUES
        ('${PLATFORM_ADMIN_ID}', 'ops@bisika.cd', 'Platform Super Admin', 'scrypt:fakehash', 'super_admin', 'active');

      INSERT INTO platform_sessions (platform_admin_id, token_hash, expires_at) VALUES
        ('${PLATFORM_ADMIN_ID}', '${VALID_PLATFORM_TOKEN_HASH}', now() + interval '1 day');

      INSERT INTO agencies (id, organization_id, code, name, city) VALUES
        ('${AGENCY_A}', '${ORG_A}', 'LSH', 'Agence Lubumbashi', 'Lubumbashi'),
        ('${AGENCY_B}', '${ORG_B}', 'KLZ', 'Agence Kolwezi', 'Kolwezi');

      INSERT INTO users (id, organization_id, email, full_name, role, status, password_hash) VALUES
        ('${USER_A}', '${ORG_A}', 'admin@shared-example.cd', 'Owner A', 'owner', 'active', 'scrypt:hashA'),
        ('${USER_B}', '${ORG_B}', 'admin@shared-example.cd', 'Owner B', 'owner', 'active', 'scrypt:hashB');

      INSERT INTO user_agencies (organization_id, user_id, agency_id) VALUES
        ('${ORG_A}', '${USER_A}', '${AGENCY_A}'),
        ('${ORG_B}', '${USER_B}', '${AGENCY_B}');

      INSERT INTO auth_sessions (organization_id, user_id, active_agency_id, token_hash, expires_at, revoked_at) VALUES
        ('${ORG_A}', '${USER_A}', '${AGENCY_A}', '${VALID_SESSION_TOKEN_HASH_A}', now() + interval '1 day', NULL),
        ('${ORG_A}', '${USER_A}', '${AGENCY_A}', '${REVOKED_SESSION_TOKEN_HASH_A}', now() + interval '1 day', now());

      INSERT INTO password_reset_tokens (organization_id, user_id, token_hash, expires_at, used_at) VALUES
        ('${ORG_A}', '${USER_A}', '${VALID_RESET_TOKEN_HASH_A}', now() + interval '30 minutes', NULL),
        ('${ORG_A}', '${USER_A}', '${USED_RESET_TOKEN_HASH_A}', now() + interval '30 minutes', now()),
        ('${ORG_A}', '${USER_A}', '${EXPIRED_RESET_TOKEN_HASH_A}', now() - interval '5 minutes', NULL);

      INSERT INTO devices (id, organization_id, agency_id, terminal_code, installation_id, label) VALUES
        ('${DEVICE_A}', '${ORG_A}', '${AGENCY_A}', 'G01', '13100000-0000-4000-8000-000000000001', 'Terminal A1'),
        ('${DEVICE_A2}', '${ORG_A}', '${AGENCY_A}', 'G02', '13100000-0000-4000-8000-000000000002', 'Terminal A2'),
        ('${DEVICE_B}', '${ORG_B}', '${AGENCY_B}', 'G01', '23100000-0000-4000-8000-000000000002', 'Terminal B1');

      INSERT INTO locations (id, organization_id, code, name, city) VALUES
        ('${LOC_A_ORIG}', '${ORG_A}', 'LSH', 'Lubumbashi', 'Lubumbashi'),
        ('${LOC_A_DEST}', '${ORG_A}', 'KLZ', 'Kolwezi', 'Kolwezi'),
        ('${LOC_B_ORIG}', '${ORG_B}', 'KLZ', 'Kolwezi', 'Kolwezi'),
        ('${LOC_B_DEST}', '${ORG_B}', 'LKS', 'Likasi', 'Likasi');

      INSERT INTO routes (id, organization_id, code, origin_location_id, destination_location_id) VALUES
        ('${ROUTE_A}', '${ORG_A}', 'LSH-KLZ', '${LOC_A_ORIG}', '${LOC_A_DEST}'),
        ('${ROUTE_B}', '${ORG_B}', 'KLZ-LKS', '${LOC_B_ORIG}', '${LOC_B_DEST}');

      INSERT INTO vehicles (id, organization_id, home_agency_id, code, plate_number, capacity) VALUES
        ('${VEHICLE_A}', '${ORG_A}', '${AGENCY_A}', 'BUS-01', 'KN-1001-AA', 45),
        ('${VEHICLE_B}', '${ORG_B}', '${AGENCY_B}', 'BUS-01', 'LW-2002-BB', 45);

      INSERT INTO departures (id, organization_id, agency_id, route_id, vehicle_id, reference, scheduled_at, capacity_snapshot) VALUES
        ('${DEP_A}', '${ORG_A}', '${AGENCY_A}', '${ROUTE_A}', '${VEHICLE_A}', 'DEP-A-001', now() + interval '2 hours', 45),
        ('${DEP_B}', '${ORG_B}', '${AGENCY_B}', '${ROUTE_B}', '${VEHICLE_B}', 'DEP-B-001', now() + interval '2 hours', 45);

      INSERT INTO cash_sessions (id, session_group_id, organization_id, agency_id, device_id, opened_by_user_id, currency, opening_amount) VALUES
        ('${CASH_A}', '1b100000-0000-4000-8000-000000000001', '${ORG_A}', '${AGENCY_A}', '${DEVICE_A}', '${USER_A}', 'CDF', 50000),
        ('${CASH_B}', '2b100000-0000-4000-8000-000000000002', '${ORG_B}', '${AGENCY_B}', '${DEVICE_B}', '${USER_B}', 'CDF', 80000);

      INSERT INTO sales (id, organization_id, agency_id, departure_id, device_id, agent_user_id, client_sale_id, reference, local_sequence, currency, total_amount, client_occurred_at) VALUES
        ('${SALE_A}', '${ORG_A}', '${AGENCY_A}', '${DEP_A}', '${DEVICE_A}', '${USER_A}', '18100000-0000-4000-8000-000000000001', 'SALE-A-001', 1, 'CDF', 25000, now()),
        ('${SALE_B}', '${ORG_B}', '${AGENCY_B}', '${DEP_B}', '${DEVICE_B}', '${USER_B}', '28100000-0000-4000-8000-000000000002', 'SALE-B-001', 1, 'CDF', 30000, now());

      INSERT INTO tickets (id, organization_id, sale_id, departure_id, issued_by_device_id, reference, passenger_name, boarding_order, fare_amount, currency) VALUES
        ('${TICKET_A}', '${ORG_A}', '${SALE_A}', '${DEP_A}', '${DEVICE_A}', 'BT-A-000001', 'Jean Mutombo', 1, 25000, 'CDF');

      INSERT INTO parcels (id, organization_id, agency_id, device_id, recorded_by_user_id, destination_location_id, client_parcel_id, reference, local_sequence, sender_name, sender_phone, recipient_name, recipient_phone, description, fee_amount, fee_currency) VALUES
        ('${PARCEL_A}', '${ORG_A}', '${AGENCY_A}', '${DEVICE_A}', '${USER_A}', '${LOC_A_DEST}', '1a100000-0000-4000-8000-000000000001', 'CL-A-000001', 1, 'Sender A', '0991111111', 'Recipient A', '0992222222', 'Colis test', 15000, 'CDF');

      INSERT INTO payments (id, organization_id, agency_id, sale_id, cash_session_id, device_id, recorded_by_user_id, client_payment_id, method, amount, currency, paid_at) VALUES
        ('${PAY_A}', '${ORG_A}', '${AGENCY_A}', '${SALE_A}', '${CASH_A}', '${DEVICE_A}', '${USER_A}', '1c100000-0000-4000-8000-000000000001', 'cash', 25000, 'CDF', now()),
        ('${PAY_B}', '${ORG_B}', '${AGENCY_B}', '${SALE_B}', '${CASH_B}', '${DEVICE_B}', '${USER_B}', '2c100000-0000-4000-8000-000000000002', 'cash', 30000, 'CDF', now());

      INSERT INTO cash_movements (id, organization_id, cash_session_id, payment_id, recorded_by_user_id, kind, direction, amount, occurred_at) VALUES
        ('${MOV_A}', '${ORG_A}', '${CASH_A}', '${PAY_A}', '${USER_A}', 'ticket_payment', 'in', 25000, now());

      -- 3. Switch the connection permanently to the restricted NOBYPASSRLS runtime role.
      SET ROLE bisika_app;
    `);
  });

  afterAll(async () => {
    await pg.close();
  });

  it("verifies runtime role bisika_app is NOBYPASSRLS and non-superuser", async () => {
    const status = await verifyRuntimeRoleSafety(db);
    expect(status.currentUser).toBe("bisika_app");
    expect(status.isSuperuser).toBe(false);
    expect(status.hasBypassRls).toBe(false);
  });

  it("fails closed when tenant context is missing", async () => {
    expect(await db.select().from(schema.organizations)).toHaveLength(0);
    expect(await db.select().from(schema.agencies)).toHaveLength(0);
    expect(await db.select().from(schema.users)).toHaveLength(0);
    expect(await db.select().from(schema.sales)).toHaveLength(0);
    expect(await db.select().from(schema.payments)).toHaveLength(0);
    expect(await db.select().from(schema.cashMovements)).toHaveLength(0);
    expect(await db.select().from(schema.platformAdmins)).toHaveLength(0);

    await expect(
      db.insert(schema.agencies).values({
        organizationId: ORG_A,
        code: "NOCTX",
        name: "Should fail",
        city: "Lubumbashi",
      }),
    ).rejects.toThrow();

    await expect(withTenantTx(db, null, async () => "nope")).rejects.toThrow(
      MissingTenantContextError,
    );
    await expect(
      withTenantTx(db, { organizationId: "not-a-uuid" }, async () => "nope"),
    ).rejects.toThrow(MissingTenantContextError);
    await expect(withPlatformAdminTx(db, null, async () => "nope")).rejects.toThrow(
      MissingPlatformContextError,
    );
  });

  it("prevents Organization A from reading Organization B data", async () => {
    const result = await withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) => ({
      orgs: await tx.select().from(schema.organizations),
      agencies: await tx.select().from(schema.agencies),
      users: await tx.select().from(schema.users),
      departures: await tx.select().from(schema.departures),
      sales: await tx.select().from(schema.sales),
      payments: await tx.select().from(schema.payments),
      cashSessions: await tx.select().from(schema.cashSessions),
      platformAdmins: await tx.select().from(schema.platformAdmins),
    }));

    expect(result.orgs.map((o) => o.id)).toEqual([ORG_A]);
    expect(result.agencies.map((a) => a.id)).toEqual([AGENCY_A]);
    expect(result.users.map((u) => u.id)).toEqual([USER_A]);
    expect(result.departures.map((d) => d.id)).toEqual([DEP_A]);
    expect(result.sales.map((s) => s.id)).toEqual([SALE_A]);
    expect(result.payments.map((p) => p.id)).toEqual([PAY_A]);
    expect(result.cashSessions.map((c) => c.id)).toEqual([CASH_A]);
    // Tenant context CANNOT read platform admin tables.
    expect(result.platformAdmins).toHaveLength(0);
  });

  it("prevents Organization A from modifying or spoofing Organization B data", async () => {
    // Updating Org B row under Org A context must affect 0 rows.
    const updated = await withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
      tx
        .update(schema.agencies)
        .set({ name: "Hijacked" })
        .where(eq(schema.agencies.id, AGENCY_B))
        .returning(),
    );
    expect(updated).toHaveLength(0);

    // Confirm Org B row is unchanged.
    const orgBAgency = await withTenantTx(
      db,
      { organizationId: ORG_B, userId: USER_B },
      async (tx) => tx.select().from(schema.agencies).where(eq(schema.agencies.id, AGENCY_B)),
    );
    expect(orgBAgency[0]?.name).toBe("Agence Kolwezi");

    // Inserting a row with organizationId = ORG_B under ORG_A context must fail RLS WITH CHECK.
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.insert(schema.agencies).values({
          organizationId: ORG_B,
          code: "SPOOF",
          name: "Spoofed",
          city: "Kolwezi",
        }),
      ),
    ).rejects.toThrow();
  });

  it("prevents Organization A from creating cross-tenant relationships to Organization B records", async () => {
    // 1. User-Agency link referencing Org B agency
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.insert(schema.userAgencies).values({
          organizationId: ORG_A,
          userId: USER_A,
          agencyId: AGENCY_B,
        }),
      ),
    ).rejects.toThrow();

    // 2. Departure referencing Org B vehicle
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.insert(schema.departures).values({
          organizationId: ORG_A,
          agencyId: AGENCY_A,
          routeId: ROUTE_A,
          vehicleId: VEHICLE_B,
          reference: "DEP-CROSS-ORG",
          scheduledAt: new Date(Date.now() + 3600_000),
          capacitySnapshot: 40,
        }),
      ),
    ).rejects.toThrow();

    // 3. Payment referencing Org B sale
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.insert(schema.payments).values({
          organizationId: ORG_A,
          agencyId: AGENCY_A,
          saleId: SALE_B,
          cashSessionId: CASH_A,
          deviceId: DEVICE_A,
          recordedByUserId: USER_A,
          clientPaymentId: "1c200000-0000-4000-8000-000000000099",
          method: "cash",
          amount: 1000,
          currency: "CDF",
          paidAt: new Date(),
        }),
      ),
    ).rejects.toThrow();

    // 4. Ticket with mismatched currency vs parent sale (cross-table integrity!)
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.insert(schema.tickets).values({
          organizationId: ORG_A,
          saleId: SALE_A, // CDF sale
          departureId: DEP_A,
          issuedByDeviceId: DEVICE_A,
          reference: "BT-BAD-CURR",
          passengerName: "Mismatch",
          boardingOrder: 2,
          fareAmount: 1000,
          currency: "USD",
        }),
      ),
    ).rejects.toThrow();

    // 5. Cash movement referencing Org B payment
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.insert(schema.cashMovements).values({
          organizationId: ORG_A,
          cashSessionId: CASH_A,
          paymentId: PAY_B,
          recordedByUserId: USER_A,
          kind: "ticket_payment",
          direction: "in",
          amount: 1000,
          occurredAt: new Date(),
        }),
      ),
    ).rejects.toThrow();
  });

  it("never leaks tenant context across reused pooled connections (commit & rollback)", async () => {
    // Transaction 1: Org A commits
    const rowsA = await withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
      tx.select().from(schema.sales),
    );
    expect(rowsA).toHaveLength(1);
    expect(rowsA[0]?.id).toBe(SALE_A);

    // Immediately after commit on same connection: ZERO rows visible
    expect(await db.select().from(schema.sales)).toHaveLength(0);

    // Transaction 2: Org A throws -> rollback
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async () => {
        throw new Error("simulated failure");
      }),
    ).rejects.toThrow("simulated failure");

    // Immediately after rollback on same connection: ZERO rows visible
    expect(await db.select().from(schema.sales)).toHaveLength(0);

    // Transaction 3: Org B sees ONLY Org B
    const rowsB = await withTenantTx(db, { organizationId: ORG_B, userId: USER_B }, async (tx) =>
      tx.select().from(schema.sales),
    );
    expect(rowsB).toHaveLength(1);
    expect(rowsB[0]?.id).toBe(SALE_B);
  });

  it("keeps platform admin context strictly isolated from tenant operational/financial tables", async () => {
    const res = await withPlatformAdminTx(
      db,
      { platformAdminId: PLATFORM_ADMIN_ID, role: "super_admin" },
      async (tx) => ({
        orgs: await tx.select().from(schema.organizations),
        admins: await tx.select().from(schema.platformAdmins),
        sales: await tx.select().from(schema.sales),
        payments: await tx.select().from(schema.payments),
        parcels: await tx.select().from(schema.parcels),
        cashMovements: await tx.select().from(schema.cashMovements),
      }),
    );

    expect(res.orgs).toHaveLength(2);
    expect(res.admins).toHaveLength(1);
    expect(res.sales).toHaveLength(0);
    expect(res.payments).toHaveLength(0);
    expect(res.parcels).toHaveLength(0);
    expect(res.cashMovements).toHaveLength(0);

    // After platform tx commits, platform mode must NOT linger on the connection.
    expect(await db.select().from(schema.organizations)).toHaveLength(0);
    expect(await db.select().from(schema.platformAdmins)).toHaveLength(0);
  });

  it("protects financial records, immutability, and V1.0 domain CHECK/exclusion invariants", async () => {
    // 1. UPDATE & DELETE prohibited on payments (append-only)
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.update(schema.payments).set({ amount: 1 }).where(eq(schema.payments.id, PAY_A)),
      ),
    ).rejects.toThrow();

    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.delete(schema.payments).where(eq(schema.payments.id, PAY_A)),
      ),
    ).rejects.toThrow();

    // 2. Duplicate cash_movement for same payment_id blocked (double-counting guard)
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.insert(schema.cashMovements).values({
          organizationId: ORG_A,
          cashSessionId: CASH_A,
          paymentId: PAY_A,
          recordedByUserId: USER_A,
          kind: "ticket_payment",
          direction: "in",
          amount: 25000,
          occurredAt: new Date(),
        }),
      ),
    ).rejects.toThrow();

    // 3. DELETE prohibited on sales, tickets, parcels, cash_sessions
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.delete(schema.sales).where(eq(schema.sales.id, SALE_A)),
      ),
    ).rejects.toThrow();

    // 4. CASH-06: closing cash session with non-zero variance and no closing_note rejected
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx
          .update(schema.cashSessions)
          .set({
            closedAt: new Date(),
            closedByUserId: USER_A,
            expectedAmount: 75000,
            countedAmount: 70000,
            varianceAmount: -5000,
            closingNote: "   ",
          })
          .where(eq(schema.cashSessions.id, CASH_A)),
      ),
    ).rejects.toThrow();

    // 5. RG-06: departed_at without confirmed_by_user_id rejected
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx
          .update(schema.departures)
          .set({ status: "departed", departedAt: new Date() })
          .where(eq(schema.departures.id, DEP_A)),
      ),
    ).rejects.toThrow();

    // 6. RG-07: parcel status 'loaded' without departure_id rejected
    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.update(schema.parcels).set({ status: "loaded" }).where(eq(schema.parcels.id, PARCEL_A)),
      ),
    ).rejects.toThrow();

    // 7. Overlapping capacity allocations rejected by btree_gist EXCLUDE constraint
    await withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) => {
      await tx.insert(schema.departureCapacityAllocations).values({
        organizationId: ORG_A,
        departureId: DEP_A,
        deviceId: DEVICE_A,
        rangeStart: 1,
        rangeEnd: 20,
      });
    });

    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.insert(schema.departureCapacityAllocations).values({
          organizationId: ORG_A,
          departureId: DEP_A,
          deviceId: DEVICE_A2,
          rangeStart: 15,
          rangeEnd: 30,
        }),
      ),
    ).rejects.toThrow();

    // 8. Overlapping route_fares windows rejected by btree_gist EXCLUDE constraint
    const t0 = new Date("2026-01-01T00:00:00Z");
    const t1 = new Date("2026-06-01T00:00:00Z");
    await withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) => {
      await tx.insert(schema.routeFares).values({
        organizationId: ORG_A,
        routeId: ROUTE_A,
        currency: "CDF",
        amount: 25000,
        effectiveFrom: t0,
        effectiveTo: null,
      });
    });

    await expect(
      withTenantTx(db, { organizationId: ORG_A, userId: USER_A }, async (tx) =>
        tx.insert(schema.routeFares).values({
          organizationId: ORG_A,
          routeId: ROUTE_A,
          currency: "CDF",
          amount: 28000,
          effectiveFrom: t1,
          effectiveTo: null,
        }),
      ),
    ).rejects.toThrow();
  });

  it("supports scoped SECURITY DEFINER pre-auth lookups under bisika_app without broad bypass", async () => {
    const activeSession = await resolveAuthSessionByTokenHash(db, VALID_SESSION_TOKEN_HASH_A);
    expect(activeSession).not.toBeNull();
    expect(activeSession?.organizationId).toBe(ORG_A);
    expect(activeSession?.userId).toBe(USER_A);
    expect(activeSession?.assignedAgencyIds).toEqual([AGENCY_A]);

    const revokedSession = await resolveAuthSessionByTokenHash(db, REVOKED_SESSION_TOKEN_HASH_A);
    expect(revokedSession).toBeNull();

    const platformSession = await resolvePlatformSessionByTokenHash(db, VALID_PLATFORM_TOKEN_HASH);
    expect(platformSession).not.toBeNull();
    expect(platformSession?.platformAdminId).toBe(PLATFORM_ADMIN_ID);
    expect(platformSession?.role).toBe("super_admin");

    // Same email in two organizations resolves distinctly by org slug.
    const loginA = await lookupLoginUserByOrgAndEmail(
      db,
      "katanga-express",
      "admin@shared-example.cd",
    );
    const loginB = await lookupLoginUserByOrgAndEmail(
      db,
      "lualaba-trans",
      "admin@shared-example.cd",
    );
    expect(loginA?.organizationId).toBe(ORG_A);
    expect(loginA?.passwordHash).toBe("scrypt:hashA");
    expect(loginB?.organizationId).toBe(ORG_B);
    expect(loginB?.passwordHash).toBe("scrypt:hashB");

    // Platform admin lookup returns only platform admin credentials, never company users.
    const platformAdminLogin = await lookupPlatformAdminByEmail(db, "OPS@bisika.cd");
    expect(platformAdminLogin).not.toBeNull();
    expect(platformAdminLogin?.platformAdminId).toBe(PLATFORM_ADMIN_ID);
    expect(platformAdminLogin?.role).toBe("super_admin");
    expect(platformAdminLogin?.status).toBe("active");
    expect(await lookupPlatformAdminByEmail(db, "admin@shared-example.cd")).toBeNull();

    // Password reset token lookup returns only active, unused, unexpired tokens.
    const validReset = await resolvePasswordResetTokenByHash(db, VALID_RESET_TOKEN_HASH_A);
    expect(validReset).not.toBeNull();
    expect(validReset?.organizationId).toBe(ORG_A);
    expect(validReset?.userId).toBe(USER_A);
    expect(validReset?.orgStatus).toBe("active");
    expect(validReset?.userStatus).toBe("active");
    expect(await resolvePasswordResetTokenByHash(db, USED_RESET_TOKEN_HASH_A)).toBeNull();
    expect(await resolvePasswordResetTokenByHash(db, EXPIRED_RESET_TOKEN_HASH_A)).toBeNull();
    expect(await resolvePasswordResetTokenByHash(db, "not-a-sha256-hex")).toBeNull();

    // Confirm raw table reads are still blocked outside tenant context.
    const rawCount = await db.execute(sql`SELECT count(*)::int AS c FROM auth_sessions`);
    expect(Number(rawCount.rows[0]?.c)).toBe(0);
    const rawResetCount = await db.execute(
      sql`SELECT count(*)::int AS c FROM password_reset_tokens`,
    );
    expect(Number(rawResetCount.rows[0]?.c)).toBe(0);

    // Confirm Organization B cannot read or consume Organization A password reset tokens.
    const orgBResetTokens = await withTenantTx(
      db,
      { organizationId: ORG_B, userId: USER_B },
      async (tx) => tx.select().from(schema.passwordResetTokens),
    );
    expect(orgBResetTokens).toHaveLength(0);
  });

  it("executes auth repository session, password reset, and platform admin flows under bisika_app RLS", async () => {
    const authRepo = await import("../auth-repository");
    const now = new Date();
    const expires = new Date(now.getTime() + 3600_000);
    const loginHash = "1".repeat(64);
    const resetHash = "2".repeat(64);
    const platformHash = "3".repeat(64);

    // 1. Create tenant login session + audit log inside withTenantTx
    const profile = await withTenantTx(
      db,
      { organizationId: ORG_A, userId: USER_A },
      async (tx) =>
        authRepo.createTenantLoginSession(tx as never, {
          organizationId: ORG_A,
          userId: USER_A,
          role: "owner",
          tokenHash: loginHash,
          ipAddress: "127.0.0.1",
          userAgent: "vitest",
          expiresAt: expires,
          now,
          upgradedPasswordHash: null,
          rememberMe: false,
        }),
    );
    expect(profile?.organization.id).toBe(ORG_A);
    expect(profile?.user.id).toBe(USER_A);

    const resolvedSession = await resolveAuthSessionByTokenHash(db, loginHash);
    expect(resolvedSession).not.toBeNull();

    // 2. Issue password reset token & consume atomically (must revoke active login session!)
    const target = await withTenantTx(
      db,
      { organizationId: ORG_A, userId: USER_A },
      async (tx) =>
        authRepo.issuePasswordResetToken(tx as never, {
          organizationId: ORG_A,
          userId: USER_A,
          tokenHash: resetHash,
          expiresAt: expires,
          now,
        }),
    );
    expect(target?.to).toBe("admin@shared-example.cd");
    expect(target?.organizationDisplayName).toBe("Katanga Express");

    const resolvedReset = await resolvePasswordResetTokenByHash(db, resetHash);
    expect(resolvedReset).not.toBeNull();

    // Org B cannot consume Org A's reset token under RLS.
    const crossOrgConsume = await withTenantTx(
      db,
      { organizationId: ORG_B, userId: USER_B },
      async (tx) =>
        authRepo.consumePasswordResetAndRevokeSessions(tx as never, {
          organizationId: ORG_A,
          userId: USER_A,
          tokenId: resolvedReset!.tokenId,
          newPasswordHash: "v1$scrypt$cross-org-denied",
          now,
        }),
    );
    expect(crossOrgConsume.consumed).toBe(false);

    // Org A consumes reset token -> revokes active login session!
    const consumed = await withTenantTx(
      db,
      { organizationId: ORG_A, userId: USER_A },
      async (tx) =>
        authRepo.consumePasswordResetAndRevokeSessions(tx as never, {
          organizationId: ORG_A,
          userId: USER_A,
          tokenId: resolvedReset!.tokenId,
          newPasswordHash: "v1$scrypt$updated-hash",
          now,
        }),
    );
    expect(consumed.consumed).toBe(true);
    expect(consumed.revokedSessionsCount).toBeGreaterThanOrEqual(1);
    expect(await resolveAuthSessionByTokenHash(db, loginHash)).toBeNull();
    expect(await resolvePasswordResetTokenByHash(db, resetHash)).toBeNull();

    // 3. Platform admin login session + profile + logout under withPlatformAdminTx
    const admin = await withPlatformAdminTx(
      db,
      { platformAdminId: PLATFORM_ADMIN_ID, role: "super_admin" },
      async (tx) =>
        authRepo.createPlatformLoginSession(tx as never, {
          platformAdminId: PLATFORM_ADMIN_ID,
          tokenHash: platformHash,
          ipAddress: "127.0.0.1",
          userAgent: "vitest",
          expiresAt: expires,
          now,
          upgradedPasswordHash: null,
        }),
    );
    expect(admin?.id).toBe(PLATFORM_ADMIN_ID);

    const platformSession = await resolvePlatformSessionByTokenHash(db, platformHash);
    expect(platformSession).not.toBeNull();

    const fetchedAdmin = await withPlatformAdminTx(
      db,
      { platformAdminId: PLATFORM_ADMIN_ID, role: "super_admin" },
      async (tx) => authRepo.findSafePlatformAdminProfile(tx as never, PLATFORM_ADMIN_ID),
    );
    expect(fetchedAdmin?.email).toBe("ops@bisika.cd");

    const revoked = await withPlatformAdminTx(
      db,
      { platformAdminId: PLATFORM_ADMIN_ID, role: "super_admin" },
      async (tx) =>
        authRepo.revokePlatformSessionById(tx as never, {
          platformAdminId: PLATFORM_ADMIN_ID,
          sessionId: platformSession!.sessionId,
          now,
          source: "cookie",
        }),
    );
    expect(revoked).toBe(true);
    expect(await resolvePlatformSessionByTokenHash(db, platformHash)).toBeNull();
  });
});
