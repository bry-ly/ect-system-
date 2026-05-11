import { listCoursesWithSections } from "./actions";
import CoursesClient from "./courses-client";

export default async function CoursesPage() {
  const courses = await listCoursesWithSections();
  return <CoursesClient initialCourses={courses} />;
}
