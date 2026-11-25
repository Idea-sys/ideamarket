/** Formats database UTC timestamps without depending on the viewer's local timezone. */
export function persianIdeaDate(value: string): string {
  if (!value) return "تاریخ نامشخص";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "تاریخ نامشخص";
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}
