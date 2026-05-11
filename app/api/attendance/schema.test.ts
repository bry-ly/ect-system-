import { describe, it, expect } from "vitest";
import { attendanceBodySchema } from "./schema";

const base = {
  token: "abc123xyz",
  studentNumber: "2023-001",
  fullName: "Juan Dela Cruz",
  section: "BSIT 3A",
  course: "CS301 — OS",
  lat: 14.5995,
  lng: 120.9842,
  accuracyMeters: 10,
};

describe("attendanceBodySchema", () => {
  it("accepts a valid payload", () => {
    const r = attendanceBodySchema.safeParse(base);
    expect(r.success).toBe(true);
  });

  it("trims string fields", () => {
    const r = attendanceBodySchema.safeParse({
      ...base,
      studentNumber: "  2023-001  ",
      fullName: "  Juan  ",
    });
    expect(r.data?.studentNumber).toBe("2023-001");
    expect(r.data?.fullName).toBe("Juan");
  });

  it("accepts accuracyMeters=null", () => {
    const r = attendanceBodySchema.safeParse({
      ...base,
      accuracyMeters: null,
    });
    expect(r.success).toBe(true);
  });

  it("accepts missing accuracyMeters", () => {
    const { accuracyMeters, ...rest } = base;
    void accuracyMeters;
    const r = attendanceBodySchema.safeParse(rest);
    expect(r.success).toBe(true);
  });

  it("rejects out-of-range latitude", () => {
    const r = attendanceBodySchema.safeParse({ ...base, lat: 120 });
    expect(r.success).toBe(false);
  });

  it("rejects out-of-range longitude", () => {
    const r = attendanceBodySchema.safeParse({ ...base, lng: 200 });
    expect(r.success).toBe(false);
  });

  it("rejects non-finite coords (NaN)", () => {
    const r = attendanceBodySchema.safeParse({ ...base, lat: NaN });
    expect(r.success).toBe(false);
  });

  it("rejects empty student number", () => {
    const r = attendanceBodySchema.safeParse({
      ...base,
      studentNumber: "   ",
    });
    expect(r.success).toBe(false);
  });

  it("rejects empty full name", () => {
    const r = attendanceBodySchema.safeParse({ ...base, fullName: "" });
    expect(r.success).toBe(false);
  });
});
