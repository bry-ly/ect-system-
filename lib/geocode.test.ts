import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  reverseGeocode,
  __resetGeocoderForTests,
  __setGeocoderIntervalForTests,
} from "./geocode";

function mockFetchOk(displayName: string | undefined) {
  return vi.fn(async () =>
    new Response(
      JSON.stringify({ display_name: displayName ?? "" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    )
  );
}

describe("reverseGeocode", () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = process.env.NOMINATIM_USER_AGENT;

  beforeEach(() => {
    __resetGeocoderForTests();
    // Fast tests: 50 ms between requests, not 1.1 s.
    __setGeocoderIntervalForTests(50);
    process.env.NOMINATIM_USER_AGENT = "test-agent (ci@example.com)";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env.NOMINATIM_USER_AGENT = originalEnv;
    __resetGeocoderForTests();
  });

  it("returns null when NOMINATIM_USER_AGENT is missing", async () => {
    delete process.env.NOMINATIM_USER_AGENT;
    const spy = vi.fn();
    globalThis.fetch = spy as unknown as typeof fetch;
    const res = await reverseGeocode(14.5995, 120.9842);
    expect(res).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("fetches and returns display_name", async () => {
    const spy = mockFetchOk("Manila, Metro Manila, Philippines");
    globalThis.fetch = spy as unknown as typeof fetch;
    const res = await reverseGeocode(14.5995, 120.9842);
    expect(res).toBe("Manila, Metro Manila, Philippines");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("caches rounded coordinates and skips fetch on repeat", async () => {
    const spy = mockFetchOk("Somewhere");
    globalThis.fetch = spy as unknown as typeof fetch;
    const a = await reverseGeocode(14.59951, 120.98421); // rounds to same key
    const b = await reverseGeocode(14.59953, 120.98424);
    expect(a).toBe("Somewhere");
    expect(b).toBe("Somewhere");
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("serializes rapid calls at >= minIntervalMs apart", async () => {
    const timestamps: number[] = [];
    globalThis.fetch = (async () => {
      timestamps.push(Date.now());
      return new Response(JSON.stringify({ display_name: "X" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof fetch;

    // Five DIFFERENT coordinates to avoid cache.
    const calls = [
      [14.5, 120.9],
      [15.5, 121.9],
      [16.5, 122.9],
      [17.5, 123.9],
      [18.5, 124.9],
    ];
    await Promise.all(calls.map(([la, lo]) => reverseGeocode(la, lo)));
    expect(timestamps).toHaveLength(5);
    // Each consecutive pair should be at least ~50 ms apart (minus small
    // scheduling jitter).
    for (let i = 1; i < timestamps.length; i++) {
      const gap = timestamps[i] - timestamps[i - 1];
      expect(gap).toBeGreaterThanOrEqual(40);
    }
  });

  it("returns null when fetch fails", async () => {
    globalThis.fetch = (async () => {
      throw new Error("boom");
    }) as unknown as typeof fetch;
    const res = await reverseGeocode(1, 2);
    expect(res).toBeNull();
  });

  it("returns null for non-finite coords without hitting fetch", async () => {
    const spy = vi.fn();
    globalThis.fetch = spy as unknown as typeof fetch;
    const res = await reverseGeocode(NaN, 0);
    expect(res).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("returns null when response has no display_name", async () => {
    globalThis.fetch = (async () =>
      new Response("{}", { status: 200 })) as unknown as typeof fetch;
    const res = await reverseGeocode(1, 2);
    expect(res).toBeNull();
  });
});
