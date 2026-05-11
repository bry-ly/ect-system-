import { describe, it, expect } from "vitest";
import { buildReport } from "./aggregate";

const now = new Date("2026-01-01T00:00:00Z");
const sessions = [
  { id: "s1", title: "L1", startsAt: now, sectionId: "secA", sectionName: "A" },
  { id: "s2", title: "L2", startsAt: now, sectionId: "secA", sectionName: "A" },
  { id: "s3", title: "L3", startsAt: now, sectionId: "secB", sectionName: "B" },
];
const students = [
  {
    rosterEntryId: "r1",
    studentNumber: "2023-1",
    fullName: "Alice",
    email: "a@x.com",
    sectionId: "secA",
    sectionName: "A",
  },
  {
    rosterEntryId: "r2",
    studentNumber: "2023-2",
    fullName: "Bob",
    email: "b@x.com",
    sectionId: "secA",
    sectionName: "A",
  },
  {
    rosterEntryId: "r3",
    studentNumber: "2023-3",
    fullName: "Carol",
    email: "c@x.com",
    sectionId: "secB",
    sectionName: "B",
  },
];

describe("buildReport", () => {
  it("marks session-outside-section as unavailable", () => {
    const r = buildReport(sessions, students, []);
    const alice = r.students.find((s) => s.rosterEntryId === "r1")!;
    expect(alice.cells["s3"]).toBe("unavailable");
    const carol = r.students.find((s) => s.rosterEntryId === "r3")!;
    expect(carol.cells["s1"]).toBe("unavailable");
    expect(carol.cells["s2"]).toBe("unavailable");
  });

  it("marks absent when no submission", () => {
    const r = buildReport(sessions, students, []);
    const alice = r.students.find((s) => s.rosterEntryId === "r1")!;
    expect(alice.cells["s1"]).toBe("absent");
    expect(alice.cells["s2"]).toBe("absent");
    expect(alice.attendedCount).toBe(0);
    expect(alice.applicableCount).toBe(2);
    expect(alice.percentage).toBe(0);
  });

  it("marks attended when submission exists", () => {
    const r = buildReport(sessions, students, [
      { rosterEntryId: "r1", sessionId: "s1" },
      { rosterEntryId: "r1", sessionId: "s2" },
    ]);
    const alice = r.students.find((s) => s.rosterEntryId === "r1")!;
    expect(alice.cells["s1"]).toBe("attended");
    expect(alice.cells["s2"]).toBe("attended");
    expect(alice.percentage).toBe(100);
  });

  it("computes partial attendance percentage", () => {
    const r = buildReport(sessions, students, [
      { rosterEntryId: "r2", sessionId: "s1" },
    ]);
    const bob = r.students.find((s) => s.rosterEntryId === "r2")!;
    expect(bob.attendedCount).toBe(1);
    expect(bob.applicableCount).toBe(2);
    expect(bob.percentage).toBe(50);
  });

  it("ignores submissions without a rosterEntryId (anonymous)", () => {
    const r = buildReport(sessions, students, [
      { rosterEntryId: null, sessionId: "s1" },
    ]);
    expect(r.students.every((s) => s.attendedCount === 0)).toBe(true);
  });

  it("returns 0% when there are no applicable sessions", () => {
    const r = buildReport(
      sessions.filter((s) => s.sectionId === "secA"),
      [students[2]], // Carol in secB
      []
    );
    expect(r.students[0].percentage).toBe(0);
    expect(r.students[0].applicableCount).toBe(0);
  });
});
