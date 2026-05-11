"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { toastAction } from "@/lib/toast";
import { changeSection } from "../../onboarding/actions";

type SectionRow = {
  sectionId: string;
  sectionName: string;
  courseId: string;
  courseCode: string;
  courseName: string;
};

export default function ChangeSectionCard({
  currentSectionId,
  currentCourseLabel,
  currentSectionLabel,
  semesterLabel,
  sections,
}: {
  currentSectionId: string;
  currentCourseLabel: string;
  currentSectionLabel: string;
  semesterLabel: string;
  sections: SectionRow[];
}) {
  const router = useRouter();
  const currentCourseId = useMemo(
    () => sections.find((s) => s.sectionId === currentSectionId)?.courseId ?? "",
    [sections, currentSectionId]
  );

  const [editing, setEditing] = useState(false);
  const [courseId, setCourseId] = useState(currentCourseId);
  const [sectionId, setSectionId] = useState(currentSectionId);
  const [submitting, setSubmitting] = useState(false);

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

  const sectionsForCourse = useMemo(
    () => sections.filter((s) => s.courseId === courseId),
    [sections, courseId]
  );

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    if (sectionId === currentSectionId) {
      setEditing(false);
      return;
    }
    setSubmitting(true);
    const result = await toastAction(() => changeSection(sectionId), {
      loading: "Updating section…",
      success: "Section updated",
      description: { success: `You're now in a new section for ${semesterLabel}.` },
    });
    setSubmitting(false);
    if (result.ok) {
      setEditing(false);
      router.refresh();
    }
  }

  if (!editing) {
    return (
      <div className="border-border flex flex-col gap-3 rounded-md border p-4">
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-xs uppercase tracking-wider">
            {semesterLabel}
          </span>
          <span className="text-base font-semibold">
            {currentCourseLabel}
          </span>
          <span className="text-muted-foreground text-sm">
            Section {currentSectionLabel}
          </span>
        </div>
        <Button
          variant="outline"
          onClick={() => setEditing(true)}
          className="self-start"
        >
          Change section
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border-border flex flex-col gap-4 rounded-md border p-4"
    >
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Course</span>
        <select
          value={courseId}
          onChange={(e) => {
            setCourseId(e.target.value);
            const firstSection = sections.find(
              (s) => s.courseId === e.target.value
            );
            setSectionId(firstSection?.sectionId ?? "");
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
            Pick a section
          </option>
          {sectionsForCourse.map((s) => (
            <option key={s.sectionId} value={s.sectionId}>
              {s.sectionName}
            </option>
          ))}
        </select>
      </label>

      <div className="flex gap-2">
        <Button
          type="submit"
          disabled={submitting || sectionId === currentSectionId}
        >
          {submitting ? "Saving…" : "Save"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setEditing(false);
            setCourseId(currentCourseId);
            setSectionId(currentSectionId);
          }}
          disabled={submitting}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
