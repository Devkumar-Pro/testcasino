/** @jest-environment node */
import { AppError } from "@/lib/http/errors";
import { MemoryStore, rateLimit, STORE_TIMEOUT_MS, type RateLimitStore } from "@/lib/http/rate-limit";

describe("MemoryStore", () => {
  it("counts hits within a window and resets after it", async () => {
    let now = 1_000_000;
    const store = new MemoryStore(() => now);

    expect((await store.hit("k", 1000)).count).toBe(1);
    expect((await store.hit("k", 1000)).count).toBe(2);
    expect((await store.hit("other", 1000)).count).toBe(1);

    now += 1001;
    expect((await store.hit("k", 1000)).count).toBe(1);
  });
});

describe("rateLimit", () => {
  it("allows up to the limit, then throws 429 with Retry-After", async () => {
    const store = new MemoryStore();
    await rateLimit("login:x", 2, 60, store);
    await rateLimit("login:x", 2, 60, store);

    const err = await rateLimit("login:x", 2, 60, store).catch((e) => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(429);
    expect(err.code).toBe("RATE_LIMITED");
    expect(Number(err.headers["Retry-After"])).toBeGreaterThan(0);
  });

  it("fails closed (503) instead of hanging when the store never answers", async () => {
    jest.useFakeTimers();
    jest.spyOn(console, "error").mockImplementation(() => {});
    const hung: RateLimitStore = { hit: () => new Promise(() => {}) };

    const pending = rateLimit("login:z", 10, 60, hung).catch((e) => e);
    await jest.advanceTimersByTimeAsync(STORE_TIMEOUT_MS + 1);
    const err = await pending;
    jest.useRealTimers();

    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(503);
  });

  it("fails closed (503) when the store is unavailable", async () => {
    const broken: RateLimitStore = { hit: () => Promise.reject(new Error("ECONNREFUSED")) };
    jest.spyOn(console, "error").mockImplementation(() => {});

    const err = await rateLimit("login:y", 10, 60, broken).catch((e) => e);
    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(503);
    expect(err.code).toBe("SERVICE_UNAVAILABLE");
  });
});
