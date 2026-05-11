import { EventEmitter } from "node:events";

/**
 * In-process pub/sub for live attendance updates.
 *
 * Scope & limitations:
 *   - Works within ONE Node.js process. The attendance POST handler emits
 *     here, and the SSE route handler subscribes here.
 *   - If the app is deployed across multiple server instances (e.g., a
 *     horizontally-scaled Vercel or K8s setup), each instance has its own
 *     bus, and listeners will miss events emitted on other instances.
 *     When we hit that scale, swap this for a Redis pub/sub (redis package
 *     or @upstash/redis) keyed by `attendance:${sessionId}`.
 *   - Events are ephemeral — subscribers only see events emitted *after*
 *     they subscribe. The SSE route handler explicitly sends an initial
 *     snapshot from the DB on connect to fill the gap.
 */

export type SubmissionEvent = {
  id: string;
  sessionId: string;
  studentNumber: string;
  fullName: string;
  section: string;
  course: string;
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  address: string | null;
  verified: boolean;
  submittedAt: string; // ISO
};

type Events = {
  submission: [SubmissionEvent];
  update: [SubmissionEvent];
};

class TypedEmitter extends EventEmitter {
  override emit<K extends keyof Events>(event: K, ...args: Events[K]): boolean {
    return super.emit(event, ...args);
  }
  override on<K extends keyof Events>(
    event: K,
    listener: (...args: Events[K]) => void
  ): this {
    return super.on(event, listener);
  }
  override off<K extends keyof Events>(
    event: K,
    listener: (...args: Events[K]) => void
  ): this {
    return super.off(event, listener);
  }
}

// One emitter per process, shared across requests. Keys are sessionIds.
const buses = new Map<string, TypedEmitter>();

export function getSessionBus(sessionId: string): TypedEmitter {
  let b = buses.get(sessionId);
  if (!b) {
    b = new TypedEmitter();
    // Allow up to 100 faculty tabs watching the same session.
    b.setMaxListeners(100);
    buses.set(sessionId, b);
  }
  return b;
}

export function emitSubmission(event: SubmissionEvent): void {
  getSessionBus(event.sessionId).emit("submission", event);
}

export function emitUpdate(event: SubmissionEvent): void {
  getSessionBus(event.sessionId).emit("update", event);
}
