"use client";

import { PlusIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { type SectionForRoster, type StudentRow } from "./actions";
import { AddStudentDialog } from "./add-student-dialog";

export default function StudentsClient({
  sections,
  students,
}: {
  sections: SectionForRoster[];
  students: StudentRow[];
}) {
  const [search, setSearch] = useState("");
  const [filterCourse, setFilterCourse] = useState("");
  const [filterSection, setFilterSection] = useState("");

  const courses = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of sections) {
      if (!map.has(s.courseCode)) map.set(s.courseCode, s.courseName);
    }
    return [...map.entries()].map(([code, name]) => ({ code, name }));
  }, [sections]);

  const sectionOptions = useMemo(() => {
    const filtered = filterCourse
      ? sections.filter((s) => s.courseCode === filterCourse)
      : sections;
    const seen = new Set<string>();
    return filtered.filter((s) => {
      if (seen.has(s.sectionName)) return false;
      seen.add(s.sectionName);
      return true;
    });
  }, [sections, filterCourse]);

  const filtered = useMemo(() => {
    let result = students;
    if (filterCourse) {
      result = result.filter((s) => s.courseCode === filterCourse);
    }
    if (filterSection) {
      result = result.filter((s) => s.sectionName === filterSection);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (s) =>
          s.fullName.toLowerCase().includes(q) ||
          s.studentNumber.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q)
      );
    }
    return result;
  }, [students, search, filterCourse, filterSection]);

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Students</h1>
          <p className="text-muted-foreground text-sm">
            {students.length} student{students.length === 1 ? "" : "s"} across{" "}
            {sections.length} section{sections.length === 1 ? "" : "s"}.
          </p>
        </div>
        <AddStudentDialog
          sections={sections}
          trigger={
            <Button size="sm">
              <PlusIcon />
              Add students
            </Button>
          }
        />
      </header>

      {students.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="border-input bg-background focus-within:ring-ring/50 focus-within:border-ring flex h-8 flex-1 max-w-xs items-center gap-2 rounded-md border px-2.5 focus-within:ring-1">
            <MagnifyingGlassIcon className="text-muted-foreground size-3.5 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search…"
              className="h-full flex-1 bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </div>
          <select
            value={filterCourse}
            onChange={(e) => {
              setFilterCourse(e.target.value);
              setFilterSection("");
            }}
            className="border-input bg-background focus:border-ring focus:ring-ring/50 h-8 rounded-md border px-2.5 text-xs outline-none focus:ring-1"
          >
            <option value="">All courses</option>
            {courses.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
              </option>
            ))}
          </select>
          <select
            value={filterSection}
            onChange={(e) => setFilterSection(e.target.value)}
            className="border-input bg-background focus:border-ring focus:ring-ring/50 h-8 rounded-md border px-2.5 text-xs outline-none focus:ring-1"
          >
            <option value="">All sections</option>
            {sectionOptions.map((s) => (
              <option key={s.sectionId} value={s.sectionName}>
                {s.sectionName}
              </option>
            ))}
          </select>
          {(search || filterCourse || filterSection) && (
            <span className="text-muted-foreground text-xs">
              {filtered.length} result{filtered.length === 1 ? "" : "s"}
            </span>
          )}
        </div>
      )}

      {students.length === 0 ? (
        <div className="text-muted-foreground flex items-center justify-center rounded-md border border-dashed p-12 text-sm">
          No students yet. Click &ldquo;Add students&rdquo; to get started.
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student No.</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>Course</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={5}
                    className="text-muted-foreground h-24 text-center text-sm"
                  >
                    No students match your filters.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs">
                      {s.studentNumber}
                    </TableCell>
                    <TableCell className="font-medium">{s.fullName}</TableCell>
                    <TableCell className="text-muted-foreground text-xs">
                      {s.email}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{s.sectionName}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">{s.courseCode}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
