/**
 * Runs once before the server handles requests. Validates the server environment so a
 * misconfigured deploy (e.g. production without REDIS_URL, malformed keys) fails at
 * startup instead of returning 500s on every request.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getEnv } = await import("@/lib/env");
  getEnv();
}
