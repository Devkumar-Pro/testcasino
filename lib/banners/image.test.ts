/** @jest-environment node */
import { detectImageType, readImageUpload } from "@/lib/banners/image";
import { MAX_BANNER_IMAGE_BYTES } from "@/lib/banners/constants";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];
const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0];
const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 0];
const SVG = [...Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')];

const file = (bytes: number[], type = "image/png", name = "x.png") => new File([new Uint8Array(bytes)], name, { type });

describe("detectImageType", () => {
  it("identifies JPEG, PNG and WebP from magic bytes", () => {
    expect(detectImageType(new Uint8Array(PNG))).toBe("image/png");
    expect(detectImageType(new Uint8Array(JPEG))).toBe("image/jpeg");
    expect(detectImageType(new Uint8Array(WEBP))).toBe("image/webp");
  });

  it("rejects SVG, other RIFF files and truncated input", () => {
    expect(detectImageType(new Uint8Array(SVG))).toBeNull();
    expect(detectImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20]))).toBeNull();
    expect(detectImageType(new Uint8Array([0x89, 0x50]))).toBeNull();
  });
});

describe("readImageUpload", () => {
  it("uses the sniffed type, not the declared one", async () => {
    const upload = await readImageUpload(file(JPEG, "image/png", "photo.png"), "desktopImage", true);
    expect(upload).toMatchObject({ mimeType: "image/jpeg", byteSize: JPEG.length });
  });

  it("rejects an SVG disguised as a PNG", async () => {
    await expect(readImageUpload(file(SVG, "image/png", "x.png"), "desktopImage", true)).rejects.toMatchObject({
      status: 400,
      details: [{ path: "desktopImage", message: expect.stringContaining("JPEG") }],
    });
  });

  it("requires a file only when asked", async () => {
    await expect(readImageUpload(undefined, "mobileImage", true)).rejects.toMatchObject({ status: 400 });
    await expect(readImageUpload(file([]), "mobileImage", true)).rejects.toMatchObject({ status: 400 });
    await expect(readImageUpload(undefined, "mobileImage", false)).resolves.toBeUndefined();
  });

  it("rejects files over the size limit", async () => {
    const big = new File([new Uint8Array(MAX_BANNER_IMAGE_BYTES + 1)], "big.png", { type: "image/png" });
    await expect(readImageUpload(big, "desktopImage", true)).rejects.toMatchObject({
      status: 400,
      details: [{ path: "desktopImage", message: expect.stringContaining("2 MB") }],
    });
  });
});
