import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { PlanCode, SubscriptionStatus } from "@/lib/subscription-policy";

export type SubscriptionPlan = {
  id: string;
  code: PlanCode;
  title: string;
  amount: string | null;
  currency: string | null;
  durationDays: number | null;
  enabled: boolean;
};

export type SubscriptionRecord = {
  id: string;
  code: PlanCode;
  title: string;
  status: SubscriptionStatus;
  effectiveStatus: SubscriptionStatus;
  paymentVerified: boolean;
  amount: string | null;
  currency: string | null;
  durationDays: number | null;
  startsAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

export type BusinessSubscriptionState = {
  active: SubscriptionRecord | null;
  pending: SubscriptionRecord | null;
  history: SubscriptionRecord[];
  usedTrial: boolean;
  canStartTrial: boolean;
  premium: boolean;
  saveLimit: number;
};

export type AdminSubscriptionItem = SubscriptionRecord & {
  businessUserId: string;
  businessName: string;
  email: string;
};

const idSchema = z.string().regex(/^[1-9][0-9]{0,19}$/);
const adminListSchema = z
  .object({
    status: z.enum(["all", "pending", "active", "expired", "cancelled"]).default("pending"),
    search: z.string().trim().max(100).default(""),
    page: z.number().int().min(1).max(10000).default(1),
  })
  .strict();

export const getSubscriptionPlansFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readSubscriptionPlans } = await import("./subscriptions.server");
  return readSubscriptionPlans();
});

export const getMySubscriptionFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readBusinessSubscription } = await import("./subscriptions.server");
  return readBusinessSubscription();
});

export const requestPaidSubscriptionFn = createServerFn({ method: "POST" })
  .validator(z.object({ code: z.enum(["pro", "enterprise"]) }).strict())
  .handler(async ({ data }) => {
    const { requestPaidSubscription } = await import("./subscriptions.server");
    return requestPaidSubscription(data.code);
  });

export const startBusinessTrialFn = createServerFn({ method: "POST" }).handler(async () => {
  const { startBusinessTrial } = await import("./subscriptions.server");
  return startBusinessTrial();
});

export const cancelMyPendingSubscriptionFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: idSchema }).strict())
  .handler(async ({ data }) => {
    const { cancelMyPendingSubscription } = await import("./subscriptions.server");
    return cancelMyPendingSubscription(data.id);
  });

export const getBusinessInsightsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { readPremiumBusinessInsights } = await import("./subscriptions.server");
  return readPremiumBusinessInsights();
});

export const getAdminSubscriptionsFn = createServerFn({ method: "GET" })
  .validator(adminListSchema)
  .handler(async ({ data }) => {
    const { readAdminSubscriptions } = await import("./subscriptions.server");
    return readAdminSubscriptions(data);
  });

export const cancelAdminPendingSubscriptionFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: idSchema, reason: z.string().trim().min(10).max(500) }).strict())
  .handler(async ({ data }) => {
    const { cancelAdminPendingSubscription } = await import("./subscriptions.server");
    return cancelAdminPendingSubscription(data);
  });
