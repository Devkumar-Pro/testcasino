import "server-only";
import { AppError } from "@/lib/http/errors";
import { getRedis } from "@/lib/redis";

/** Result of counting one hit in a fixed window. */
export type Hit = { count: number; resetInMs: number };

export interface RateLimitStore {
  hit(key: string, windowMs: number): Promise<Hit>;
}

/** Per-process store: dev/test only. Limits are not shared between instances. */
export class MemoryStore implements RateLimitStore {
  private buckets = new Map<string, { count: number; resetAt: number }>();
  private lastSweep = 0;

  constructor(private now: () => number = Date.now) {}

  async hit(key: string, windowMs: number): Promise<Hit> {
    const now = this.now();
    this.sweep(now);

    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;
    return { count: bucket.count, resetInMs: bucket.resetAt - now };
  }

  private sweep(now: number) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}

// INCR and set the expiry in one atomic step, so a crash can't leave a key that never expires.
const HIT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then redis.call('PEXPIRE', KEYS[1], ARGV[1]); ttl = tonumber(ARGV[1]) end
return {count, ttl}
`;

export class RedisStore implements RateLimitStore {
  constructor(private getClient: typeof getRedis) {}

  async hit(key: string, windowMs: number): Promise<Hit> {
    const client = await this.getClient();
    if (!client) throw new Error("Redis not configured");
    const [count, ttl] = (await client.eval(HIT_SCRIPT, {
      keys: [`rl:${key}`],
      arguments: [String(windowMs)],
    })) as [number, number];
    return { count: Number(count), resetInMs: Number(ttl) };
  }
}

const memoryStore = new MemoryStore();
const redisStore = new RedisStore(getRedis);

async function defaultStore(): Promise<RateLimitStore> {
  return (await getRedis()) ? redisStore : memoryStore;
}

/** Upper bound for resolving the store and counting one hit. A hung store must not hang requests. */
export const STORE_TIMEOUT_MS = 2_500;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Rate-limit store timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Throws 429 RATE_LIMITED once `key` exceeds `limit` hits within `windowSeconds`.
 *
 * Fails CLOSED and FAST: if Redis is configured but unreachable or slow, the request is
 * refused (503) within STORE_TIMEOUT_MS rather than let through unlimited or left hanging.
 * For auth endpoints, refusing is safer than allowing unlimited password guesses.
 */
export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  store?: RateLimitStore,
): Promise<void> {
  let hit: Hit;
  try {
    hit = await withTimeout(
      (async () => (store ?? (await defaultStore())).hit(key, windowSeconds * 1000))(),
      STORE_TIMEOUT_MS,
    );
  } catch (err) {
    console.error("[rate-limit] store unavailable:", err instanceof Error ? err.message : err);
    throw new AppError(503, "SERVICE_UNAVAILABLE", "Service temporarily unavailable");
  }

  if (hit.count > limit) {
    throw new AppError(429, "RATE_LIMITED", "Too many requests, try again later", undefined, {
      "Retry-After": String(Math.max(1, Math.ceil(hit.resetInMs / 1000))),
    });
  }
}
