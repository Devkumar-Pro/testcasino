/** @jest-environment node */
import { EncryptJWT, SignJWT } from "jose";
import { createAccessToken, verifyAccessToken } from "@/lib/auth/access-token";
import { ACCESS_TOKEN_TTL_SECONDS, TOKEN_AUDIENCE, TOKEN_ISSUER } from "@/lib/auth/config";

const claims = { sub: "user-1", sid: "session-1", role: "PLAYER" as const };
const key = () => new Uint8Array(Buffer.from(process.env.AUTH_ACCESS_KEY!, "base64"));

describe("access token (JWE)", () => {
  afterEach(() => jest.useRealTimers());

  it("round-trips claims", async () => {
    const token = await createAccessToken(claims);
    await expect(verifyAccessToken(token)).resolves.toEqual(claims);
  });

  it("is encrypted: claims are not readable from the token", async () => {
    const token = await createAccessToken(claims);
    const decodedParts = token.split(".").map((p) => Buffer.from(p, "base64url").toString("latin1"));
    expect(decodedParts.join(" ")).not.toContain("user-1");
    expect(decodedParts.join(" ")).not.toContain("PLAYER");
  });

  it("returns null for missing, garbage and tampered tokens", async () => {
    const token = await createAccessToken(claims);
    const parts = token.split(".");
    const ct = Buffer.from(parts[3], "base64url");
    ct[0] ^= 0xff;
    parts[3] = ct.toString("base64url");

    await expect(verifyAccessToken(undefined)).resolves.toBeNull();
    await expect(verifyAccessToken("not-a-token")).resolves.toBeNull();
    await expect(verifyAccessToken(parts.join("."))).resolves.toBeNull();
  });

  it("rejects a token encrypted with another key", async () => {
    const forged = await new EncryptJWT({ sid: "s", role: "ADMIN" })
      .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
      .setSubject("attacker")
      .setIssuer(TOKEN_ISSUER)
      .setAudience(TOKEN_AUDIENCE)
      .setExpirationTime("1h")
      .encrypt(new Uint8Array(32).fill(9));
    await expect(verifyAccessToken(forged)).resolves.toBeNull();
  });

  it("rejects a plain signed JWT (alg confusion)", async () => {
    const signed = await new SignJWT({ sid: "s", role: "ADMIN" })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject("attacker")
      .setIssuer(TOKEN_ISSUER)
      .setAudience(TOKEN_AUDIENCE)
      .setExpirationTime("1h")
      .sign(key());
    await expect(verifyAccessToken(signed)).resolves.toBeNull();
  });

  it("rejects the wrong audience and invalid roles", async () => {
    const wrongAud = await new EncryptJWT({ sid: "s", role: "PLAYER" })
      .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
      .setSubject("u")
      .setIssuer(TOKEN_ISSUER)
      .setAudience("other-service")
      .setExpirationTime("1h")
      .encrypt(key());
    const badRole = await new EncryptJWT({ sid: "s", role: "SUPERUSER" })
      .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
      .setSubject("u")
      .setIssuer(TOKEN_ISSUER)
      .setAudience(TOKEN_AUDIENCE)
      .setExpirationTime("1h")
      .encrypt(key());

    await expect(verifyAccessToken(wrongAud)).resolves.toBeNull();
    await expect(verifyAccessToken(badRole)).resolves.toBeNull();
  });

  it("expires after the TTL", async () => {
    jest.useFakeTimers({ now: new Date("2026-01-01T00:00:00Z") });
    const token = await createAccessToken(claims);
    jest.setSystemTime(Date.now() + (ACCESS_TOKEN_TTL_SECONDS + 1) * 1000);
    await expect(verifyAccessToken(token)).resolves.toBeNull();
  });
});
