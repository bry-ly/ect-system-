/**
 * Minimal RFC 4180 CSV parser.
 *
 * Handles:
 *   - UTF-8 BOM at the start of the input
 *   - LF and CRLF line endings
 *   - Quoted fields with embedded commas, newlines, and doubled quotes ("")
 *   - Unquoted fields
 *
 * Does NOT handle:
 *   - Custom delimiters (always comma)
 *   - Backslash-style escapes (doubled-quote is the RFC 4180 escape)
 *
 * Returns an array of rows, each row an array of raw field strings.
 * Trailing empty row (from a file ending in a newline) is elided.
 */
export function parseCsv(input: string): string[][] {
  // Strip UTF-8 BOM if present.
  let src = input;
  if (src.charCodeAt(0) === 0xfeff) src = src.slice(1);

  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let inQuotes = false;
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          // Doubled quote = literal quote.
          field += '"';
          i += 2;
          continue;
        }
        // Closing quote.
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }

    if (ch === ",") {
      row.push(field);
      field = "";
      i += 1;
      continue;
    }

    if (ch === "\r" && src[i + 1] === "\n") {
      row.push(field);
      rows.push(row);
      field = "";
      row = [];
      i += 2;
      continue;
    }

    if (ch === "\n" || ch === "\r") {
      row.push(field);
      rows.push(row);
      field = "";
      row = [];
      i += 1;
      continue;
    }

    field += ch;
    i += 1;
  }

  // Flush final field/row if there's content.
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

/**
 * Serialize a single CSV field with RFC 4180 escaping.
 *
 * Quotes the field whenever it contains a comma, quote, or newline; doubles
 * embedded quotes. Null/undefined serialize to an empty field. Numbers and
 * booleans are stringified via String().
 */
export function csvField(value: unknown): string {
  if (value === null || value === undefined) return "";
  const s = String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Serialize a row of values to a CSV line (no trailing newline).
 */
export function csvRow(values: readonly unknown[]): string {
  return values.map(csvField).join(",");
}
