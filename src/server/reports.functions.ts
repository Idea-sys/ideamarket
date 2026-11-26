/** Browser-safe typed RPC wrappers; MySQL/session modules are only imported inside handlers. */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { REPORT_CATEGORIES, type ReportStatus, type ReportTarget } from "@/lib/report-policy";

export type AdminReport = {
  id: string;
  target: ReportTarget;
  targetId: string;
  ideaId: string;
  title: string;
  excerpt: string;
  description: string;
  imageUrl: string | null;
  targetStatus: string;
  reporter: string;
  reason: string;
  status: ReportStatus;
  createdAt: string;
};
export type AdminReportPage = { items: AdminReport[]; total: number; totalPages: number };

const idSchema = z.string().regex(/^[1-9][0-9]{0,19}$/, "شناسه معتبر نیست.");
const categories = REPORT_CATEGORIES.map((entry) => entry.value) as [
  (typeof REPORT_CATEGORIES)[number]["value"],
  ...(typeof REPORT_CATEGORIES)[number]["value"][],
];
const categorySchema = z.enum(categories);
const targetSchema = z.discriminatedUnion("target", [
  z
    .object({
      target: z.literal("idea"),
      id: idSchema,
      category: categorySchema,
      detail: z.string().max(500),
    })
    .strict(),
  z
    .object({
      target: z.literal("comment"),
      id: idSchema,
      category: categorySchema,
      detail: z.string().max(500),
    })
    .strict(),
]);
const adminListSchema = z
  .object({
    status: z.enum(["all", "open", "resolved", "dismissed"]).default("open"),
    target: z.enum(["all", "idea", "comment"]).default("all"),
    search: z.string().trim().max(100).default(""),
    page: z.number().int().min(1).max(10000).default(1),
  })
  .strict();
const decisionSchema = z.discriminatedUnion("decision", [
  z.object({ id: idSchema, decision: z.literal("dismissed"), action: z.literal("none") }).strict(),
  z.object({ id: idSchema, decision: z.literal("resolved"), action: z.literal("hide") }).strict(),
]);
const restoreSchema = z.discriminatedUnion("target", [
  z.object({ target: z.literal("idea"), id: idSchema }).strict(),
  z.object({ target: z.literal("comment"), id: idSchema }).strict(),
]);

export const createReportFn = createServerFn({ method: "POST" })
  .validator(targetSchema)
  .handler(async ({ data }) => {
    const { submitReport } = await import("./reports.server");
    return submitReport(data);
  });

export const getAdminReportsFn = createServerFn({ method: "GET" })
  .validator(adminListSchema)
  .handler(async ({ data }) => {
    const { readAdminReports } = await import("./reports.server");
    return readAdminReports(data);
  });

export const reviewReportFn = createServerFn({ method: "POST" })
  .validator(decisionSchema)
  .handler(async ({ data }) => {
    const { reviewReportedContent } = await import("./reports.server");
    return reviewReportedContent(data);
  });

export const restoreReportedContentFn = createServerFn({ method: "POST" })
  .validator(restoreSchema)
  .handler(async ({ data }) => {
    const { restoreReportedContent } = await import("./reports.server");
    return restoreReportedContent(data);
  });
