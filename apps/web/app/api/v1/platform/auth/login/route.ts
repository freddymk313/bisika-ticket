import { NextResponse } from "next/server";
import {
  getServerEnv,
  getTrustedOrigins,
  getVerifiedRuntimeDb,
  handleApiError,
  loginPlatformAdmin,
} from "@/lib/server";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const db = await getVerifiedRuntimeDb();
    const env = getServerEnv();
    const result = await loginPlatformAdmin(request, {
      db,
      trustedOrigins: getTrustedOrigins(),
      appUrl: env.APP_URL,
      secureCookies: env.NODE_ENV === "production",
    });
    return NextResponse.json(result.body, {
      status: result.status,
      headers: result.headers,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
