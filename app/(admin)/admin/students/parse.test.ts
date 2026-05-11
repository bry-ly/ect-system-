import { describe, it, expect } from "vitest";
import { parseRosterCsv } from "./parse";

const validHeader = "studentNumber,fullName,email";

describe("parseRosterCsv", () => {
  it("accepts a valid roster", () => {
    const csv = `${validHeader}\n2023-001,John Doe,john@example.com\n2023-002,Jane Smith,jane@example.com`;
    const r = parseRosterCsv(csv);
    expect(r.rejected).toEqual([]);
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]).toEqual({
      studentNumber: "2023-001",
      fullName: "John Doe",
      email: "john@example.com",
    });
  });

  it("lowercases emails", () => {
    const csv = `${validHeader}\n2023-001,Me,ME@Example.COM`;
    const r = parseRosterCsv(csv);
    expect(r.rows[0].email).toBe("me@example.com");
  });

  it("trims field values", () => {
    const csv = `${validHeader}\n  2023-001  ,  John Doe  ,  john@example.com  `;
    const r = parseRosterCsv(csv);
    expect(r.rows[0]).toEqual({
      studentNumber: "2023-001",
      fullName: "John Doe",
      email: "john@example.com",
    });
  });

  it("flags missing required headers", () => {
    const csv = `studentNumber,email\n2023-001,john@example.com`;
    const r = parseRosterCsv(csv);
    expect(r.rows).toEqual([]);
    expect(r.rejected).toHaveLength(1);
    expect(r.rejected[0].reason).toMatch(/Missing required header/);
  });

  it("rejects rows with invalid email", () => {
    const csv = `${validHeader}\n2023-001,John,not-an-email`;
    const r = parseRosterCsv(csv);
    expect(r.rows).toEqual([]);
    expect(r.rejected).toHaveLength(1);
    expect(r.rejected[0].reason).toMatch(/email/);
  });

  it("rejects rows with empty studentNumber", () => {
    const csv = `${validHeader}\n ,John,john@example.com`;
    const r = parseRosterCsv(csv);
    expect(r.rows).toEqual([]);
    expect(r.rejected).toHaveLength(1);
  });

  it("dedups duplicate emails within the CSV", () => {
    const csv = `${validHeader}\n2023-001,A,same@x.com\n2023-002,B,same@x.com`;
    const r = parseRosterCsv(csv);
    expect(r.rows).toHaveLength(1);
    expect(r.rejected).toHaveLength(1);
    expect(r.rejected[0].reason).toMatch(/duplicate email/);
  });

  it("dedups duplicate studentNumbers within the CSV", () => {
    const csv = `${validHeader}\n2023-001,A,a@x.com\n2023-001,B,b@x.com`;
    const r = parseRosterCsv(csv);
    expect(r.rows).toHaveLength(1);
    expect(r.rejected).toHaveLength(1);
    expect(r.rejected[0].reason).toMatch(/duplicate studentNumber/);
  });

  it("skips blank rows", () => {
    const csv = `${validHeader}\n2023-001,John,john@example.com\n\n2023-002,Jane,jane@example.com\n`;
    const r = parseRosterCsv(csv);
    expect(r.rows).toHaveLength(2);
    expect(r.rejected).toEqual([]);
  });

  it("handles quoted full names with commas", () => {
    const csv = `${validHeader}\n2023-001,"Smith, John",john@example.com`;
    const r = parseRosterCsv(csv);
    expect(r.rows[0].fullName).toBe("Smith, John");
  });

  it("returns empty result for empty input", () => {
    expect(parseRosterCsv("")).toEqual({ rows: [], rejected: [] });
  });
});
