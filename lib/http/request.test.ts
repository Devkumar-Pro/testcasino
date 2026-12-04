/** @jest-environment node */
import { NextRequest } from "next/server";
import { z } from "zod";
import { getClientIp, parseJson } from "@/lib/http/request";

const req = (headers: Record<string, string> = {}, body?: string) =>
  new NextRequest("http://localhost:3000/api/x", { method: "POST", headers, body });

describe("getClientIp", () => {
  it("ignores X-Forwarded-For when no proxy is trusted", () => {
    expect(getClientIp(req({ "x-forwarded-for": "1.2.3.4" }), 0)).toBe("direct");
  });

  it("reads from the right, so a client can't spoof its IP by prepending", () => {
    const spoofed = req({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" });
    expect(getClientIp(spoofed, 1)).toBe("203.0.113.7");
    expect(getClientIp(req({ "x-forwarded-for": "6.6.6.6, 203.0.113.7, 10.0.0.1" }), 2)).toBe(
      "203.0.113.7",
    );
  });

  it("returns unknown when the chain is shorter than the hop count", () => {
    expect(getClientIp(req(), 1)).toBe("unknown");
  });
});

describe("parseJson", () => {
  const schema = z.object({ name: z.string().min(1) });

  it("parses a valid body", async () => {
    await expect(parseJson(req({}, '{"name":"a"}'), schema)).resolves.toEqual({ name: "a" });
  });

  it("strips unknown keys (no mass assignment)", async () => {
    await expect(
      parseJson(req({}, '{"name":"a","role":"ADMIN"}'), schema),
    ).resolves.toEqual({ name: "a" });
  });

  it("rejects malformed JSON with 400", async () => {
    await expect(parseJson(req({}, "{bad"), schema)).rejects.toMatchObject({
      status: 400,
      code: "BAD_REQUEST",
    });
  });

  it("rejects invalid fields with details", async () => {
    await expect(parseJson(req({}, '{"name":""}'), schema)).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: [expect.objectContaining({ path: "name" })],
    });
  });

  it("rejects oversized bodies with 413", async () => {
    const big = JSON.stringify({ name: "x".repeat(20_000) });
    await expect(parseJson(req({}, big), schema)).rejects.toMatchObject({ status: 413 });
  });
});
