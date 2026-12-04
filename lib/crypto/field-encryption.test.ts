/** @jest-environment node */
import { decryptField, encryptField } from "@/lib/crypto/field-encryption";

describe("field encryption (AES-256-GCM)", () => {
  it("round-trips unicode text", () => {
    const secret = "+44 7700 900123 · José";
    expect(decryptField(encryptField(secret))).toBe(secret);
  });

  it("uses a fresh IV each time (same input → different ciphertext)", () => {
    expect(encryptField("same")).not.toBe(encryptField("same"));
  });

  it("does not contain the plaintext", () => {
    expect(encryptField("1990-01-01")).not.toContain("1990");
  });

  it("rejects tampered ciphertext (auth tag check)", () => {
    const [v, iv, tag, ct] = encryptField("balance=100").split(".");
    const flipped = Buffer.from(ct, "base64url");
    flipped[0] ^= 0xff;
    expect(() => decryptField([v, iv, tag, flipped.toString("base64url")].join("."))).toThrow();
  });

  it("rejects unknown versions and malformed input", () => {
    const [, iv, tag, ct] = encryptField("x").split(".");
    expect(() => decryptField(["v9", iv, tag, ct].join("."))).toThrow("Unsupported");
    expect(() => decryptField("garbage")).toThrow("Unsupported");
  });
});
