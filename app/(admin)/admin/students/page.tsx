import Link from "next/link";
import { listFacultySections, listStudents } from "./actions";
import StudentsClient from "./students-client";

export default async function StudentsPage() {
  const [sections, students] = await Promise.all([
    listFacultySections(),
    listStudents(),
  ]);

  if (sections.length === 0) {
    return (
      <div className="flex flex-col gap-4">
        <header className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Students</h1>
          <p className="text-muted-foreground text-sm">
            Upload your class list per section as a CSV file.
          </p>
        </header>
        <div className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-12 text-sm">
          You have no sections yet.{" "}
          <Link href="/admin/courses" className="text-primary ml-1 underline">
            Create a course and section first
          </Link>
          .
        </div>
      </div>
    );
  }

  return <StudentsClient sections={sections} students={students} />;
}
