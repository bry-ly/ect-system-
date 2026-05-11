"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toastAction } from "@/lib/toast";
import { submitOnboarding } from "./actions";

type SectionRow = {
  sectionId: string;
  sectionName: string;
  courseId: string;
  courseCode: string;
  courseName: string;
};

export default function OnboardingForm({
  defaultFullName,
  defaultStudentNumber,
  sections,
}: {
  defaultFullName: string;
  defaultStudentNumber: string;
  sections: SectionRow[];
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState(defaultFullName);
  const [studentNumber, setStudentNumber] = useState(defaultStudentNumber);
  const [courseId, setCourseId] = useState<string>("");
  const [sectionId, setSectionId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  // Distinct courses for the course dropdown.
  const courses = useMemo(() => {
    const byId = new Map<
      string,
      { courseId: string; courseCode: string; courseName: string }
    >();
    for (const s of sections) {
      if (!byId.has(s.courseId)) {
        byId.set(s.courseId, {
          courseId: s.courseId,
          courseCode: s.courseCode,
          courseName: s.courseName,
        });
      }
    }
    return [...byId.values()];
  }, [sections]);

  // Sections for the currently selected course.
  const sectionsForCourse = useMemo(
    () => sections.filter((s) => s.courseId === courseId),
    [sections, courseId]
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);

    const result = await toastAction(
      () =>
        submitOnboarding({
          fullName: fullName.trim(),
          studentNumber: studentNumber.trim(),
          sectionId,
        }),
      {
        loading: "Enrolling…",
        success: "You're enrolled!",
        description: {
          success: "Your section is set for this semester.",
        },
      }
    );

    setSubmitting(false);
    if (result.ok) {
      router.push("/");
      router.refresh();
    }
  }

  const canSubmit =
    fullName.trim().length >= 2 &&
    studentNumber.trim().length >= 3 &&
    sectionId !== "" &&
    !submitting;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Full name</span>
        <input
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="e.g. Juan Dela Cruz"
          required
          minLength={2}
          maxLength={120}
          autoComplete="name"
          className="border-border bg-background focus-visible:ring-ring h-10 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
        />
        <span className="text-muted-foreground text-xs">
          This is how you&apos;ll appear on attendance records.
        </span>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Student number</span>
        <input
          type="text"
          value={studentNumber}
          onChange={(e) => setStudentNumber(e.target.value)}
          placeholder="e.g. 2023-00001"
          required
          minLength={3}
          maxLength={40}
          autoComplete="off"
          className="border-border bg-background focus-visible:ring-ring h-10 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
        />
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Course</span>
        <select
          value={courseId}
          onChange={(e) => {
            setCourseId(e.target.value);
            setSectionId(""); // reset section when course changes
          }}
          required
          className="border-border bg-background focus-visible:ring-ring h-10 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
        >
          <option value="" disabled>
            Pick a course
          </option>
          {courses.map((c) => (
            <option key={c.courseId} value={c.courseId}>
              {c.courseCode} — {c.courseName}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Section</span>
        <select
          value={sectionId}
          onChange={(e) => setSectionId(e.target.value)}
          disabled={!courseId}
          required
          className="border-border bg-background focus-visible:ring-ring h-10 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none disabled:opacity-50"
        >
          <option value="" disabled>
            {courseId ? "Pick a section" : "Pick a course first"}
          </option>
          {sectionsForCourse.map((s) => (
            <option key={s.sectionId} value={s.sectionId}>
              {s.sectionName}
            </option>
          ))}
        </select>
      </label>

      <Button type="submit" disabled={!canSubmit} className="mt-2">
        {submitting ? "Enrolling…" : "Enroll"}
      </Button>
    </form>
  );
}
