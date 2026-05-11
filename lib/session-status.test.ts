import { describe, it, expect } from "vitest";
import { effectiveStatus } from "./session-status";

const t = (iso: string) => new Date(iso);

describe("effectiveStatus", () => {
  const base = {
    startsAt: t("2026-01-01T09:00:00Z"),
    endsAt: t("2026-01-01T10:00:00Z"),
    manualOpenedAt: null,
    manualClosedAt: null,
  };

  it("returns scheduled before startsAt", () => {
    expect(effectiveStatus(base, t("2026-01-01T08:59:59Z"))).toBe("scheduled");
  });

  it("returns open between startsAt and endsAt", () => {
    expect(effectiveStatus(base, t("2026-01-01T09:30:00Z"))).toBe("open");
  });

  it("returns open right at startsAt", () => {
    expect(effectiveStatus(base, t("2026-01-01T09:00:00Z"))).toBe("open");
  });

  it("returns closed at endsAt (exclusive)", () => {
    expect(effectiveStatus(base, t("2026-01-01T10:00:00Z"))).toBe("closed");
  });

  it("returns closed after endsAt", () => {
    expect(effectiveStatus(base, t("2026-01-01T10:00:01Z"))).toBe("closed");
  });

  it("manual-open before window makes it open early", () => {
    const s = { ...base, manualOpenedAt: t("2026-01-01T08:30:00Z") };
    expect(effectiveStatus(s, t("2026-01-01T08:45:00Z"))).toBe("open");
  });

  it("manual-open is ignored if manualOpenedAt itself is in the future", () => {
    const s = { ...base, manualOpenedAt: t("2026-01-01T08:45:00Z") };
    expect(effectiveStatus(s, t("2026-01-01T08:30:00Z"))).toBe("scheduled");
  });

  it("manual-open still closes at endsAt", () => {
    const s = { ...base, manualOpenedAt: t("2026-01-01T08:30:00Z") };
    expect(effectiveStatus(s, t("2026-01-01T10:05:00Z"))).toBe("closed");
  });

  it("manual-close mid-window forces closed", () => {
    const s = { ...base, manualClosedAt: t("2026-01-01T09:15:00Z") };
    expect(effectiveStatus(s, t("2026-01-01T09:30:00Z"))).toBe("closed");
  });

  it("manual-close takes precedence over manual-open", () => {
    const s = {
      ...base,
      manualOpenedAt: t("2026-01-01T08:30:00Z"),
      manualClosedAt: t("2026-01-01T08:45:00Z"),
    };
    expect(effectiveStatus(s, t("2026-01-01T08:50:00Z"))).toBe("closed");
  });

  it("future manualClosedAt is ignored", () => {
    const s = { ...base, manualClosedAt: t("2026-01-01T11:00:00Z") };
    expect(effectiveStatus(s, t("2026-01-01T09:30:00Z"))).toBe("open");
  });
});
