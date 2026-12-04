import "server-only";
import { z } from "zod";

const base64Key32 = z
  .string()
  .refine((v) => Buffer.from(v, "base64").length === 32, {
    message: "must be 32 bytes, base64-encoded",
  });

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1),
  /** Public origin of the app, e.g. https://casino.example.com. Used for Origin checks. */
  APP_URL: z.url(),
  /** Key for encrypting access-token cookies (JWE, A256GCM). */
  AUTH_ACCESS_KEY: base64Key32,
  /** Key for encrypting sensitive DB columns at rest (AES-256-GCM). */
  DATA_ENCRYPTION_KEY: base64Key32,
  /** Redis for shared rate limiting. Required in production; dev/test fall back to memory. */
  REDIS_URL: z.url().optional(),
  /**
   * Number of trusted reverse proxies in front of the app (each appends to X-Forwarded-For).
   * 0 = X-Forwarded-For is ignored (it is client-controlled without a proxy).
   */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
}).superRefine((env, ctx) => {
  if (env.NODE_ENV === "production" && !env.REDIS_URL) {
    ctx.addIssue({ code: "custom", path: ["REDIS_URL"], message: "required in production" });
  }
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Validated server env. Throws on first use if config is missing or malformed. */
export function getEnv(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Invalid server environment: ${fields}`);
    }
    cached = parsed.data;
  }
  return cached;
}

export const isProduction = process.env.NODE_ENV === "production";
