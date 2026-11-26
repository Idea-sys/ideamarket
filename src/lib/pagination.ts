/** A small, accessible pagination window that never renders hundreds of controls. */
export function paginationPages(page: number, total: number): Array<number | "ellipsis"> {
  if (
    !Number.isSafeInteger(page) ||
    !Number.isSafeInteger(total) ||
    total < 1 ||
    page < 1 ||
    page > total
  ) {
    return [];
  }
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

  const selected = new Set([1, total, page - 1, page, page + 1]);
  const visible = [...selected].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const result: Array<number | "ellipsis"> = [];
  let prev = 0;
  for (const current of visible) {
    if (prev > 0 && current - prev === 2) result.push(prev + 1);
    else if (prev > 0 && current - prev > 2) result.push("ellipsis");
    result.push(current);
    prev = current;
  }
  return result;
}
