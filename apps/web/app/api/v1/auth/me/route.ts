import {
  getCurrentCompanyUser,
  jsonOk,
  withTenantApi,
} from "@/lib/server";

export const GET = withTenantApi(
  {
    permission: "organization:read",
    requireAgencyAssignment: false,
  },
  async ({ tx, identity }) => {
    const payload = await getCurrentCompanyUser(tx, identity);
    return jsonOk(payload, 200, { "Cache-Control": "no-store" });
  },
);
