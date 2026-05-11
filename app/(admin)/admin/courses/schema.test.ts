import { describe, it, expect } from "vitest";
import { courseInputSchema, sectionInputSchema } from "./schema";

describe("courseInputSchema", () => {
  it("accepts a valid course", () => {
    const r = courseInputSchema.safeParse({
      code: "CS301",
      name: "Operating Systems",
    });
    expect(r.success).toBe(true);
    expect(r.data).toEqual({ code: "CS301", name: "Operating Systems" });
  });

  it("trims whitespace", () => {
    const r = courseInputSchema.safeParse({
      code: "  CS301  ",
      name: "  Operating Systems  ",
    });
    expect(r.success).toBe(true);
    expect(r.data?.code).toBe("CS301");
    expect(r.data?.name).toBe("Operating Systems");
  });

  it("rejects empty code", () => {
    const r = courseInputSchema.safeParse({ code: "   ", name: "OS" });
    expect(r.success).toBe(false);
  });

  it("rejects empty name", () => {
    const r = courseInputSchema.safeParse({ code: "CS301", name: "" });
    expect(r.success).toBe(false);
  });

  it("rejects overlong code", () => {
    const r = courseInputSchema.safeParse({
      code: "x".repeat(33),
      name: "OS",
    });
    expect(r.success).toBe(false);
  });
});

describe("sectionInputSchema", () => {
  it("accepts a valid section", () => {
    const r = sectionInputSchema.safeParse({ name: "BSIT 3A" });
    expect(r.success).toBe(true);
    expect(r.data?.name).toBe("BSIT 3A");
  });

  it("rejects empty name", () => {
    const r = sectionInputSchema.safeParse({ name: "   " });
    expect(r.success).toBe(false);
  });

  it("rejects overlong name", () => {
    const r = sectionInputSchema.safeParse({ name: "x".repeat(65) });
    expect(r.success).toBe(false);
  });
});
