/** Hard cap the entire HTTP request before parsing multipart FormData. */
export const MAX_IDEA_REQUEST_BYTES = 2_500_000;

export async function readLimitedBody(
  body: ReadableStream<Uint8Array> | null,
  maxBytes = MAX_IDEA_REQUEST_BYTES,
): Promise<Uint8Array> {
  if (!body) throw new Error("درخواست بدون محتوا است.");
  const reader = body.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) throw new Error("حجم درخواست بیش از حد مجاز است.");
      parts.push(value);
    }
  } catch (error) {
    try {
      await reader.cancel();
    } catch {
      /* The payload is rejected regardless of cancel outcome. */
    }
    throw error;
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

/** Deny cross-site posts even if the browser sends cookies. */
export function isSameOriginRequest(
  requestUrl: string,
  origin: string | null,
  referer: string | null,
): boolean {
  const target = new URL(requestUrl).origin;
  if (origin) return origin === target;
  if (!referer) return false;
  try {
    return new URL(referer).origin === target;
  } catch {
    return false;
  }
}
