import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

describe("db client", () => {
  let originalUrl: string | undefined;

  beforeEach(() => {
    originalUrl = process.env.DATABASE_URL;
    vi.resetModules();
  });

  afterEach(() => {
    if (originalUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalUrl;
    }
  });

  it("module loads without throwing", async () => {
    const mod = await import("./client");
    expect(typeof mod.db).toBe("function");
    expect(mod.schema).toBeDefined();
  });

  it("db() throws a helpful error when DATABASE_URL is missing", async () => {
    delete process.env.DATABASE_URL;
    const mod = await import("./client");
    expect(() => mod.db()).toThrow(/DATABASE_URL is not set/);
  });
});
