/**
 * Deterministic test env. Runs before every test file, after next/jest loads .env,
 * so tests never depend on (or leak) real local secrets.
 */
const TEST_KEY_A = Buffer.alloc(32, 1).toString("base64");
const TEST_KEY_B = Buffer.alloc(32, 2).toString("base64");

Object.assign(process.env, {
  DATABASE_URL: "postgresql://test:test@localhost:5432/test",
  APP_URL: "http://localhost:3000",
  AUTH_ACCESS_KEY: TEST_KEY_A,
  DATA_ENCRYPTION_KEY: TEST_KEY_B,
  TRUST_PROXY_HOPS: "1",
});
delete process.env.REDIS_URL;
