/** Safe client-visible RPCs. SQL and contact reveal remain server-only. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { validPhone } from "@/lib/contact-policy";

const positiveId = z.string().regex(/^[1-9][0-9]{0,19}$/);
const filters = z
  .object({
    search: z.string().trim().max(100).default(""),
    categoryId: positiveId.nullable().default(null),
    sort: z.enum(["popular", "newest"]).default("popular"),
    page: z.number().int().min(1).max(1000).default(1),
  })
  .strict();

export const getBusinessIdeaDirectoryFn = createServerFn({ method: "GET" })
  .validator(filters)
  .handler(async ({ data }) => {
    const { readBusinessIdeaDirectory } = await import("./referrals.server");
    return readBusinessIdeaDirectory(data);
  });

export const getSentIntroductionsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readSentIntroductions } = await import("./referrals.server");
  return readSentIntroductions();
});

export const getReceivedIntroductionsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readReceivedIntroductions } = await import("./referrals.server");
  return readReceivedIntroductions();
});

export const requestIntroductionFn = createServerFn({ method: "POST" })
  .validator(
    z.object({ ideaId: positiveId, message: z.string().trim().min(10).max(1000) }).strict(),
  )
  .handler(async ({ data }) => {
    const { requestIntroduction } = await import("./referrals.server");
    return requestIntroduction(data.ideaId, data.message);
  });

export const answerIntroductionFn = createServerFn({ method: "POST" })
  .validator(z.object({ inquiryId: positiveId, decision: z.enum(["accept", "decline"]) }).strict())
  .handler(async ({ data }) => {
    const { answerIntroduction } = await import("./referrals.server");
    return answerIntroduction(data.inquiryId, data.decision);
  });

export const getMyContactSettingsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readMyContactSettings } = await import("./referrals.server");
  return readMyContactSettings();
});

export const saveMyContactSettingsFn = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        phone: z
          .string()
          .trim()
          .max(24)
          .refine((value) => !value || validPhone(value), {
            message: "شماره تماس معتبر وارد کنید.",
          }),
        contactPreference: z.enum(["none", "email", "phone", "both"]),
      })
      .strict(),
  )
  .handler(async ({ data }) => {
    const { writeMyContactSettings } = await import("./referrals.server");
    return writeMyContactSettings(data.phone, data.contactPreference);
  });

export const getAdminIntroductionsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readAdminIntroductions } = await import("./referrals.server");
  return readAdminIntroductions();
});
