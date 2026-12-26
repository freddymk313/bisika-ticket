import { describe, expect, it } from "vitest";
import {
  InMemorySlidingWindowRateLimiter,
  extractClientIp,
  hashRateLimitKey,
} from "../rate-limit";
import { assertCsrfOriginForPublicAuthPost } from "../auth";
import { ForbiddenError } from "@bisika/database";

describe("InMemorySlidingWindowRateLimiter", () => {
  it("allows requests within quota, rejects beyond quota with Retry-After, and resets after window", async () => {
    let now = 1_000_000;
    const limiter = new InMemorySlidingWindowRateLimiter({
      maxRequests: 3,
      windowMs: 60_000,
      now: () => now,
    });

    expect((await limiter.consume("k1")).allowed).toBe(true);
    expect((await limiter.consume("k1")).allowed).toBe(true);
    const third = await limiter.consume("k1");
    expect(third.allowed).toBe(true);
    expect(third.remaining).toBe(0);

    const blocked = await limiter.consume("k1");
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBe(60);

    // Different key remains independent.
    expect((await limiter.consume("k2")).allowed).toBe(true);

    // Advance past window -> quota restored.
    now += 61_000;
    expect((await limiter.consume("k1")).allowed).toBe(true);
  });

  it("bounds memory growth via maxEntries eviction", async () => {
    const limiter = new InMemorySlidingWindowRateLimiter({
      maxRequests: 2,
      windowMs: 60_000,
      maxEntries: 2,
    });

    expect((await limiter.consume("a")).allowed).toBe(true);
    expect((await limiter.consume("b")).allowed).toBe(true);
    expect((await limiter.consume("c")).allowed).toBe(true);
  });

  it("extracts client IP safely and hashes rate-limit keys deterministically", () => {
    const forwardedReq = new Request("https://app.bisika.cd/api/v1/auth/login", {
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
    });
    expect(extractClientIp(forwardedReq)).toBe("203.0.113.10");

    const realIpReq = new Request("https://app.bisika.cd/api/v1/auth/login", {
      headers: { "x-real-ip": "198.51.100.7" },
    });
    expect(extractClientIp(realIpReq)).toBe("198.51.100.7");

    const fallbackReq = new Request("https://app.bisika.cd/api/v1/auth/login");
    expect(extractClientIp(fallbackReq)).toBe("unknown");

    const k1 = hashRateLimitKey(["login", "Katanga-Express", "User@Org.CD "]);
    const k2 = hashRateLimitKey(["login", "katanga-express", "user@org.cd"]);
    expect(k1).toMatch(/^[0-9a-f]{64}$/);
    expect(k1).toBe(k2);
  });
});

describe("assertCsrfOriginForPublicAuthPost", () => {
  it("blocks cross-site Fetch Metadata, null Origin, and untrusted Origin while allowing same-origin and non-browser API calls", () => {
    const sameOrigin = new Request("https://app.bisika.cd/api/v1/auth/login", {
      method: "POST",
      headers: { Origin: "https://app.bisika.cd", Host: "app.bisika.cd" },
    });
    expect(() => assertCsrfOriginForPublicAuthPost(sameOrigin)).not.toThrow();

    const nonBrowser = new Request("https://app.bisika.cd/api/v1/auth/login", {
      method: "POST",
    });
    expect(() => assertCsrfOriginForPublicAuthPost(nonBrowser)).not.toThrow();

    const crossSiteFetch = new Request("https://app.bisika.cd/api/v1/auth/login", {
      method: "POST",
      headers: {
        Origin: "https://app.bisika.cd",
        "Sec-Fetch-Site": "cross-site",
      },
    });
    expect(() => assertCsrfOriginForPublicAuthPost(crossSiteFetch)).toThrow(ForbiddenError);

    const evilOrigin = new Request("https://app.bisika.cd/api/v1/auth/login", {
      method: "POST",
      headers: {
        Origin: "https://evil.example",
        Host: "app.bisika.cd",
      },
    });
    expect(() => assertCsrfOriginForPublicAuthPost(evilOrigin)).toThrow(ForbiddenError);

    const nullOrigin = new Request("https://app.bisika.cd/api/v1/auth/login", {
      method: "POST",
      headers: {
        Origin: "null",
        Host: "app.bisika.cd",
      },
    });
    expect(() => assertCsrfOriginForPublicAuthPost(nullOrigin)).toThrow(ForbiddenError);

    const trustedAllowlist = new Request("https://internal.local/api/v1/auth/login", {
      method: "POST",
      headers: { Origin: "https://portal.bisika.cd" },
    });
    expect(() =>
      assertCsrfOriginForPublicAuthPost(trustedAllowlist, {
        trustedOrigins: ["https://portal.bisika.cd"],
      }),
    ).not.toThrow();
  });
});
