/** Publicly imported RPC wrappers. Database implementations stay server-only. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const websiteSchema = z
  .string()
  .trim()
  .max(512)
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return (
        ["http:", "https:"].includes(url.protocol) &&
        !!url.hostname &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  }, "نشانی وب‌سایت باید یک آدرس http یا https معتبر باشد.");

export const getBusinessSettingsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readBusinessSettings } = await import("./profile-extras.server");
  return readBusinessSettings();
});

export const updateBusinessSettingsFn = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        displayName: z.string().trim().min(2).max(180),
        industry: z.string().trim().max(160),
        website: websiteSchema,
      })
      .strict(),
  )
  .handler(async ({ data }) => {
    const { writeBusinessSettings } = await import("./profile-extras.server");
    return writeBusinessSettings(data.displayName, data.industry, data.website);
  });

export const getMyRecentActivityFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readMyRecentActivity } = await import("./profile-extras.server");
  return readMyRecentActivity();
});

export const getBusinessInterestPulseFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readBusinessInterestPulse } = await import("./profile-extras.server");
  return readBusinessInterestPulse();
});
