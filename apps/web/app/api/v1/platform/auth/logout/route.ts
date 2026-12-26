import { NextResponse } from "next/server";
import {
  PLATFORM_SESSION_COOKIE_NAME,
  assertCsrfOriginForPublicAuthPost,
  buildClearSessionCookieHeader,
  extractSessionToken,
  getServerEnv,
  getTrustedOrigins,
  getVerifiedRuntimeDb,
  handleApiError,
  logoutPlatformAdmin,
} from "@/lib/server";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const env = getServerEnv();
    const trustedOrigins = getTrustedOrigins();
    const secureCookies = env.NODE_ENV === "production";

    if (!extractSessionToken(request, PLATFORM_SESSION_COOKIE_NAME)) {
      assertCsrfOriginForPublicAuthPost(request, { trustedOrigins });
      return NextResponse.json(
        { ok: true },
        {
          status: 200,
          headers: {
            "Cache-Control": "no-store",
            "Set-Cookie": buildClearSessionCookieHeader(PLATFORM_SESSION_COOKIE_NAME, {
              secure: secureCookies,
            }),
          },
        },
      );
    }

    const db = await getVerifiedRuntimeDb();
    const result = await logoutPlatformAdmin(request, {
      db,
      trustedOrigins,
      secureCookies,
    });
    return NextResponse.json(result.body, {
      status: result.status,
      headers: result.headers,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
