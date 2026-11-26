import { describe, expect, it } from "vitest";
import { paginationPages } from "@/lib/pagination";

describe("accessible pagination", () => {
  it("shows all pages for a short result", () => {
    expect(paginationPages(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it("keeps boundary and current pages visible", () => {
    expect(paginationPages(10, 30)).toEqual([1, "ellipsis", 9, 10, 11, "ellipsis", 30]);
    expect(paginationPages(1, 30)).toEqual([1, 2, "ellipsis", 30]);
    expect(paginationPages(30, 30)).toEqual([1, "ellipsis", 29, 30]);
  });
  it("fills one-page gaps rather than emitting an unnecessary ellipsis", () => {
    expect(paginationPages(3, 10)).toEqual([1, 2, 3, 4, "ellipsis", 10]);
  });
  it("rejects invalid ranges", () => {
    expect(paginationPages(0, 10)).toEqual([]);
    expect(paginationPages(11, 10)).toEqual([]);
    expect(paginationPages(1, 0)).toEqual([]);
    expect(paginationPages(1.5, 10)).toEqual([]);
  });
});
