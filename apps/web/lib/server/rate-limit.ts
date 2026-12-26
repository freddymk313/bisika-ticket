import "server-only";
import { createHash } from "node:crypto";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * Provider-independent rate limiter contract.
 * V1.0 defaults to an in-memory sliding-window adapter; production multi-instance
 * deployments can swap in a distributed Redis/Upstash adapter with zero caller changes.
 */
export interface RateLimiter {
  consume(key: string): Promise<RateLimitResult>;
}

export interface SlidingWindowOptions {
  maxRequests: number;
  windowMs: number;
  maxEntries?: number;
  now?: () => number;
}

export class InMemorySlidingWindowRateLimiter implements RateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;
  private readonly buckets = new Map<string, number[]>();

  constructor(options: SlidingWindowOptions) {
    if (!Number.isInteger(options.maxRequests) || options.maxRequests <= 0) {
      throw new Error("maxRequests doit etre un entier strictement positif.");
    }
    if (!Number.isInteger(options.windowMs) || options.windowMs <= 0) {
      throw new Error("windowMs doit etre un entier strictement positif.");
    }
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
    this.maxEntries = options.maxEntries ?? 10_000;
    this.now = options.now ?? Date.now;
  }

  private pruneExpired(currentTime: number): void {
    const cutoff = currentTime - this.windowMs;
    for (const [key, timestamps] of this.buckets) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        this.buckets.delete(key);
      } else {
        this.buckets.set(key, fresh);
      }
    }
  }

  async consume(key: string): Promise<RateLimitResult> {
    const currentTime = this.now();
    const cutoff = currentTime - this.windowMs;

    if (this.buckets.size >= this.maxEntries && !this.buckets.has(key)) {
      this.pruneExpired(currentTime);
      // Bounded eviction if still full under distributed spray.
      if (this.buckets.size >= this.maxEntries) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) {
          this.buckets.delete(oldestKey);
        }
      }
    }

    const existing = this.buckets.get(key) ?? [];
    const active = existing.filter((ts) => ts > cutoff);

    if (active.length >= this.maxRequests) {
      const oldest = active[0] ?? currentTime;
      const retryAfterMs = Math.max(1_000, oldest + this.windowMs - currentTime);
      this.buckets.set(key, active);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1_000),
      };
    }

    active.push(currentTime);
    // Refresh insertion order for approximate LRU eviction.
    this.buckets.delete(key);
    this.buckets.set(key, active);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0,
    };
  }
}

export interface AuthRateLimiters {
  tenantLoginIp: RateLimiter;
  tenantLoginAccount: RateLimiter;
  passwordResetIp: RateLimiter;
  passwordResetAccount: RateLimiter;
  passwordResetConfirmIp: RateLimiter;
  platformLoginIp: RateLimiter;
  platformLoginAccount: RateLimiter;
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1_000;

export function createAuthRateLimiters(now?: () => number): AuthRateLimiters {
  return {
    tenantLoginIp: new InMemorySlidingWindowRateLimiter({
      maxRequests: 20,
      windowMs: FIFTEEN_MINUTES_MS,
      now,
    }),
    tenantLoginAccount: new InMemorySlidingWindowRateLimiter({
      maxRequests: 8,
      windowMs: FIFTEEN_MINUTES_MS,
      now,
    }),
    passwordResetIp: new InMemorySlidingWindowRateLimiter({
      maxRequests: 10,
      windowMs: FIFTEEN_MINUTES_MS,
      now,
    }),
    passwordResetAccount: new InMemorySlidingWindowRateLimiter({
      maxRequests: 5,
      windowMs: FIFTEEN_MINUTES_MS,
      now,
    }),
    passwordResetConfirmIp: new InMemorySlidingWindowRateLimiter({
      maxRequests: 10,
      windowMs: FIFTEEN_MINUTES_MS,
      now,
    }),
    platformLoginIp: new InMemorySlidingWindowRateLimiter({
      maxRequests: 10,
      windowMs: FIFTEEN_MINUTES_MS,
      now,
    }),
    platformLoginAccount: new InMemorySlidingWindowRateLimiter({
      maxRequests: 5,
      windowMs: FIFTEEN_MINUTES_MS,
      now,
    }),
  };
}

declare global {
  var __bisikaAuthRateLimiters: AuthRateLimiters | undefined;
}

export function getDefaultAuthRateLimiters(): AuthRateLimiters {
  if (!globalThis.__bisikaAuthRateLimiters) {
    globalThis.__bisikaAuthRateLimiters = createAuthRateLimiters();
  }
  return globalThis.__bisikaAuthRateLimiters;
}

export function hashRateLimitKey(parts: readonly string[]): string {
  return createHash("sha256")
    .update(parts.map((part) => part.trim().toLowerCase()).join("\0"), "utf8")
    .digest("hex");
}

export function extractClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first && first.length <= 64) {
      return first;
    }
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) {
    return realIp;
  }
  return "unknown";
}
