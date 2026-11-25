/** Presentation-only formatting. Identity always comes from the server session. */
export function profileInitial(displayName: string, email: string): string {
  const source = displayName.trim() || email.trim();
  return [...source][0]?.toLocaleUpperCase("fa-IR") ?? "؟";
}

export function persianMembershipDate(createdAt: string | null): string {
  if (!createdAt) return "نامشخص";
  const date = new Date(createdAt);
  if (!Number.isFinite(date.getTime())) return "نامشخص";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}
