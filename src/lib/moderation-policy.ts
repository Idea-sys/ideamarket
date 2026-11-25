/** Pure moderation transition rules; the SQL transaction rechecks them under a row lock. */
export type ModerationDecision = "approved" | "rejected";
export type ModerationStatus = "pending" | "approved" | "rejected" | "hidden";

export function canModerateIdea(current: ModerationStatus, decision: ModerationDecision): boolean {
  return current === "pending" && (decision === "approved" || decision === "rejected");
}

export function isValidRejectionReason(reason: string): boolean {
  const value = reason.trim();
  if (value.length < 10 || value.length > 500) return false;
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 31 || code === 127) return false;
  }
  return true;
}
