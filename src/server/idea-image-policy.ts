/** Validate MIME and magic bytes of a small image before it reaches disk. */
export const MAX_IDEA_IMAGE_BYTES = 2 * 1024 * 1024;

export type ValidatedIdeaImage = {
  bytes: Buffer;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
  extension: "jpg" | "png" | "webp";
};

export function validateIdeaImage(input: Uint8Array, contentType: string): ValidatedIdeaImage {
  if (!input.byteLength || input.byteLength > MAX_IDEA_IMAGE_BYTES) {
    throw new Error("حجم تصویر باید بین ۱ بایت و ۲ مگابایت باشد.");
  }
  if (!(["image/jpeg", "image/png", "image/webp"] as string[]).includes(contentType)) {
    throw new Error("فرمت تصویر نامعتبر است.");
  }
  const bytes = Buffer.from(input);
  const jpeg = bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const png =
    bytes.length >= 24 &&
    bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    bytes.toString("ascii", 12, 16) === "IHDR";
  const webp =
    bytes.length >= 16 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP";
  if (!(
    (contentType === "image/jpeg" && jpeg) ||
    (contentType === "image/png" && png) ||
    (contentType === "image/webp" && webp)
  )) {
    throw new Error("محتوای فایل با نوع تصویر انتخاب‌شده مطابقت ندارد.");
  }
  const mimeType = contentType as ValidatedIdeaImage["mimeType"];
  return {
    bytes,
    mimeType,
    extension: mimeType === "image/jpeg" ? "jpg" : mimeType === "image/png" ? "png" : "webp",
  };
}
