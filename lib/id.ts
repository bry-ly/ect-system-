import { randomBytes, randomUUID } from "node:crypto";

/**
 * Generate a random URL-safe id (12 bytes → 16-char base64url).
 *
 * Long enough to be unguessable, short enough to fit in a URL. Used as the
 * primary key for application tables and as the opaque token baked into
 * attendance session QR codes / links.
 */
export function randomId(): string {
  return randomBytes(12).toString("base64url");
}

/**
 * UUID v4. Kept around for places where we want the extra collision margin
 * (currently unused; prefer `randomId()`).
 */
export function uuid(): string {
  return randomUUID();
}
