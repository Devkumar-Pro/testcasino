import "server-only";
import { createClient } from "redis";
import { getEnv } from "@/lib/env";

const CONNECT_TIMEOUT_MS = 2_000;
/** After a failed first connection, fail immediately for this long instead of reconnecting per request. */
const FAILURE_COOLDOWN_MS = 5_000;

function buildClient(url: string, state: { everReady: boolean }) {
  return createClient({
    url,
    // Fail fast instead of queueing commands while disconnected: the caller decides what to do.
    disableOfflineQueue: true,
    socket: {
      connectTimeout: CONNECT_TIMEOUT_MS,
      // Before the first successful connection, give up after one retry so connect() rejects
      // (otherwise it retries forever and every request waiting on it hangs).
      // Once connected, keep reconnecting in the background with backoff.
      reconnectStrategy: (retries) =>
        !state.everReady && retries >= 1
          ? new Error("Redis unavailable")
          : Math.min(retries * 200, 5_000),
    },
  });
}

type Redis = ReturnType<typeof buildClient>;

const globalForRedis = globalThis as unknown as {
  redis?: Promise<Redis>;
  redisFailedAt?: number;
};

async function connect(url: string): Promise<Redis> {
  const state = { everReady: false };
  const client = buildClient(url, state);
  // Without a listener, connection errors crash the process. Log the message only (no URL/credentials).
  client.on("error", (err: Error) => console.error("[redis] error:", err.message));
  client.on("ready", () => {
    state.everReady = true;
  });
  await client.connect();
  return client;
}

/** Shared Redis client, or null when REDIS_URL is not configured (dev/test only). Rejects fast when down. */
export async function getRedis(): Promise<Redis | null> {
  const url = getEnv().REDIS_URL;
  if (!url) return null;

  const failedAt = globalForRedis.redisFailedAt;
  if (!globalForRedis.redis && failedAt && Date.now() - failedAt < FAILURE_COOLDOWN_MS) {
    throw new Error("Redis unavailable (cooling down)");
  }

  if (!globalForRedis.redis) {
    globalForRedis.redis = connect(url).catch((err) => {
      globalForRedis.redis = undefined; // retry after the cooldown
      globalForRedis.redisFailedAt = Date.now();
      throw err;
    });
  }
  return globalForRedis.redis;
}
