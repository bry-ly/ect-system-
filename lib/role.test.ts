import { describe, it, expect } from "vitest";
import { canAccessAdmin } from "./role";

describe("canAccessAdmin", () => {
  it("allows faculty", () => {
    expect(canAccessAdmin("faculty")).toBe(true);
  });
  it("allows admin", () => {
    expect(canAccessAdmin("admin")).toBe(true);
  });
  it("denies student", () => {
    expect(canAccessAdmin("student")).toBe(false);
  });
  it("denies null (unauthenticated)", () => {
    expect(canAccessAdmin(null)).toBe(false);
  });
  it("denies undefined", () => {
    expect(canAccessAdmin(undefined)).toBe(false);
  });
});
