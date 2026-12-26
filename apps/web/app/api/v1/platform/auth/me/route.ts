import {
  getCurrentPlatformAdmin,
  jsonOk,
  withPlatformApi,
} from "@/lib/server";

export const GET = withPlatformApi(
  {
    permission: "platform:organizations:read",
  },
  async ({ tx, identity }) => {
    const payload = await getCurrentPlatformAdmin(tx, identity);
    return jsonOk(payload, 200, { "Cache-Control": "no-store" });
  },
);
