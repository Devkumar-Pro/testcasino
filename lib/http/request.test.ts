/** @jest-environment node */
import { NextRequest } from "next/server";
import { z } from "zod";
import { getClientIp, parseJson, parseMultipart } from "@/lib/http/request";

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

describe("parseMultipart", () => {
  const schema = z.object({ title: z.string().min(1) });
  const multipart = (form: FormData, headers: Record<string, string> = {}) =>
    new NextRequest("http://localhost:3000/api/x", { method: "POST", body: form, headers });

  it("validates text fields and returns files by name", async () => {
    const form = new FormData();
    form.append("title", "Hello");
    form.append("role", "ADMIN");
    form.append("desktopImage", new File([new Uint8Array([1, 2, 3])], "a.png", { type: "image/png" }));

    const { fields, files } = await parseMultipart(multipart(form), schema, { maxBytes: 10_000 });
    expect(fields).toEqual({ title: "Hello" });
    expect(files.get("desktopImage")?.size).toBe(3);
  });

  it("rejects invalid fields with details", async () => {
    const form = new FormData();
    form.append("title", "");
    await expect(parseMultipart(multipart(form), schema, { maxBytes: 10_000 })).rejects.toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      details: [expect.objectContaining({ path: "title" })],
    });
  });

  it("rejects bodies that are not multipart", async () => {
    await expect(
      parseMultipart(req({ "content-type": "application/json" }, '{"title":"a"}'), schema, { maxBytes: 10_000 }),
    ).rejects.toMatchObject({ status: 400, code: "BAD_REQUEST" });
  });

  it("enforces the size cap even without a Content-Length header", async () => {
    const form = new FormData();
    form.append("title", "a");
    form.append("file", new File([new Uint8Array(5_000)], "big.bin"));
    await expect(parseMultipart(multipart(form), schema, { maxBytes: 1_000 })).rejects.toMatchObject({
      status: 413,
    });
  });

  it("rejects an oversized declared Content-Length before reading", async () => {
    const form = new FormData();
    form.append("title", "a");
    await expect(
      parseMultipart(multipart(form, { "content-length": "999999" }), schema, { maxBytes: 1_000 }),
    ).rejects.toMatchObject({ status: 413 });
  });
});
