import { NextResponse } from "next/server";
import {
  confirmPasswordReset,
  getServerEnv,
  getTrustedOrigins,
  getVerifiedRuntimeDb,
  handleApiError,
} from "@/lib/server";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const db = await getVerifiedRuntimeDb();
    const env = getServerEnv();
    const result = await confirmPasswordReset(request, {
      db,
      trustedOrigins: getTrustedOrigins(),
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
