import { AppError } from "@/lib/http/errors";
import { MAX_BANNER_IMAGE_BYTES, type BannerImageType } from "@/lib/banners/constants";

export type ImageUpload = {
  mimeType: BannerImageType;
  byteSize: number;
  data: Uint8Array<ArrayBuffer>;
};

const startsWith = (bytes: Uint8Array, signature: readonly number[], offset = 0) =>
  bytes.length >= offset + signature.length && signature.every((b, i) => bytes[offset + i] === b);

/**
 * Identifies the image from its magic bytes. The browser's declared type and the file
 * name are ignored: both are client-controlled.
 */
export function detectImageType(bytes: Uint8Array): BannerImageType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  // "RIFF" <size> "WEBP"
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return "image/webp";
  }
  return null;
}

const invalid = (field: string, message: string) =>
  new AppError(400, "VALIDATION_ERROR", "Invalid request", [{ path: field, message }]);

/** Validates one uploaded file. Returns undefined when it's optional and absent. */
export async function readImageUpload(file: File | undefined, field: string, required: true): Promise<ImageUpload>;
export async function readImageUpload(
  file: File | undefined,
  field: string,
  required: boolean,
): Promise<ImageUpload | undefined>;
export async function readImageUpload(
  file: File | undefined,
  field: string,
  required: boolean,
): Promise<ImageUpload | undefined> {
  if (!file || file.size === 0) {
    if (required) throw invalid(field, "Choose an image");
    return undefined;
  }
  if (file.size > MAX_BANNER_IMAGE_BYTES) {
    throw invalid(field, `Image must be ${MAX_BANNER_IMAGE_BYTES / (1024 * 1024)} MB or smaller`);
  }
  const data = new Uint8Array(await file.arrayBuffer());
  const mimeType = detectImageType(data);
  if (!mimeType) throw invalid(field, "Use a JPEG, PNG or WebP image");
  return { mimeType, byteSize: data.byteLength, data };
}
