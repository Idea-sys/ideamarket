/** Only typed server-function wrappers are importable from the browser. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ideaId = z.string().regex(/^[1-9][0-9]{0,19}$/, "شناسه ایده نامعتبر است.");
const listSchema = z
  .object({
    search: z.string().trim().max(100).default(""),
    status: z.enum(["all", "pending", "approved", "rejected", "hidden"]).default("pending"),
    page: z.number().int().min(1).max(10000).default(1),
  })
  .strict();
const decisionSchema = z.discriminatedUnion("decision", [
  z.object({ id: ideaId, decision: z.literal("approved") }).strict(),
  z
    .object({
      id: ideaId,
      decision: z.literal("rejected"),
      reason: z.string().trim().min(10, "برای رد ایده، دلیل حداقل ۱۰ کاراکتر لازم است.").max(500),
    })
    .strict(),
]);

export const getAdminOverviewFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readAdminOverview } = await import("./admin-moderation.server");
  return readAdminOverview();
});

export const getAdminIdeasFn = createServerFn({ method: "GET" })
  .validator(listSchema)
  .handler(async ({ data }) => {
    const { readAdminIdeas } = await import("./admin-moderation.server");
    return readAdminIdeas(data);
  });

export const moderateIdeaFn = createServerFn({ method: "POST" })
  .validator(decisionSchema)
  .handler(async ({ data }) => {
    const { moderatePendingIdea } = await import("./admin-moderation.server");
    return moderatePendingIdea(data);
  });
