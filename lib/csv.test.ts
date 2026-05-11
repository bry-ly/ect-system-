import { describe, it, expect } from "vitest";
import { parseCsv, csvField, csvRow } from "./csv";

describe("parseCsv", () => {
  it("parses a basic CSV", () => {
    const rows = parseCsv("a,b,c\n1,2,3");
    expect(rows).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });

  it("handles CRLF line endings", () => {
    const rows = parseCsv("a,b\r\n1,2\r\n");
    expect(rows).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });

  it("strips UTF-8 BOM", () => {
    const rows = parseCsv("\uFEFFa,b\n1,2");
    expect(rows[0]).toEqual(["a", "b"]);
  });

  it("handles quoted fields with embedded commas", () => {
    const rows = parseCsv('name,note\n"Doe, Jane",hello');
    expect(rows[1]).toEqual(["Doe, Jane", "hello"]);
  });

  it("handles quoted fields with embedded newlines", () => {
    const rows = parseCsv('a,b\n"hello\nworld",x');
    expect(rows[1]).toEqual(["hello\nworld", "x"]);
  });

  it("handles doubled quotes inside quoted fields", () => {
    const rows = parseCsv('a,b\n"she said ""hi""",x');
    expect(rows[1]).toEqual(['she said "hi"', "x"]);
  });

  it("preserves empty trailing fields", () => {
    const rows = parseCsv("a,b,c\n1,,3");
    expect(rows[1]).toEqual(["1", "", "3"]);
  });

  it("returns empty array for empty input", () => {
    expect(parseCsv("")).toEqual([]);
  });

  it("handles single trailing newline without emitting empty row", () => {
    const rows = parseCsv("a,b\n1,2\n");
    expect(rows).toHaveLength(2);
  });

  it("handles mixed unquoted/quoted fields across multiple lines", () => {
    const src =
      'studentNumber,fullName,email\r\n' +
      '2023-001,"Smith, John",john@example.com\r\n' +
      '2023-002,Jane Doe,jane@example.com';
    const rows = parseCsv(src);
    expect(rows).toEqual([
      ["studentNumber", "fullName", "email"],
      ["2023-001", "Smith, John", "john@example.com"],
      ["2023-002", "Jane Doe", "jane@example.com"],
    ]);
  });
});

describe("csvField", () => {
  it("passes through simple strings unquoted", () => {
    expect(csvField("hello")).toBe("hello");
  });
  it("quotes fields containing commas", () => {
    expect(csvField("a,b")).toBe('"a,b"');
  });
  it("quotes fields containing newlines", () => {
    expect(csvField("a\nb")).toBe('"a\nb"');
    expect(csvField("a\r\nb")).toBe('"a\r\nb"');
  });
  it("doubles embedded quotes and wraps in quotes", () => {
    expect(csvField('she said "hi"')).toBe('"she said ""hi"""');
  });
  it("serializes null/undefined to empty", () => {
    expect(csvField(null)).toBe("");
    expect(csvField(undefined)).toBe("");
  });
  it("stringifies numbers and booleans", () => {
    expect(csvField(42)).toBe("42");
    expect(csvField(true)).toBe("true");
  });
});

describe("csvRow", () => {
  it("joins fields with commas", () => {
    expect(csvRow(["a", "b", "c"])).toBe("a,b,c");
  });
  it("escapes each field independently", () => {
    expect(csvRow(["plain", "a,b", 'quote "x"'])).toBe(
      'plain,"a,b","quote ""x"""'
    );
  });
});
