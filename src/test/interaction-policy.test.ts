import { describe, expect, it } from "vitest";
import { canComment, canReact, cleanComment } from "@/lib/interaction-policy";

describe("interaction policy", () => {
  it("does not allow unauthenticated/admin reactions or owner reactions", () => {
    expect(canReact(null, false)).toBe(false);
    expect(canReact("admin", false)).toBe(false);
    expect(canReact("business", true)).toBe(false);
    expect(canReact("individual", false)).toBe(true);
    expect(canComment("individual")).toBe(true);
  });
  it("normalizes and validates comment text", () => {
    expect(cleanComment("  سلام به همه  ")).toBe("سلام به همه");
    expect(cleanComment("a\u0000b")).toBe(null);
    expect(cleanComment("ab")).toBe(null);
  });
});
