"use client";

import { useState, useTransition } from "react";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PlusIcon, TrashIcon, PencilSimpleIcon } from "@phosphor-icons/react";
import {
  type CourseWithSections,
  createCourse,
  createSection,
  deleteCourse,
  deleteSection,
  updateCourse,
} from "./actions";
import { toastAction } from "@/lib/toast";

type Props = { initialCourses: CourseWithSections[] };

type RunAction = (
  fn: () => Promise<{ ok: boolean; error?: string }>,
  toasts: { loading: string; success: string; description?: string }
) => void;

export default function CoursesClient({ initialCourses }: Props) {
  const [isPending, startTransition] = useTransition();
  const [newCourseOpen, setNewCourseOpen] = useState(false);

  const runAction: RunAction = (fn, toasts) => {
    startTransition(async () => {
      await toastAction(
        fn as () => Promise<
          { ok: true } | { ok: false; error?: string }
        >,
        {
          loading: toasts.loading,
          success: toasts.success,
          description: toasts.description
            ? { success: toasts.description }
            : undefined,
        }
      );
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col items-start gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Courses</h1>
          <p className="text-muted-foreground text-sm">
            Create courses and the sections you teach under each course.
          </p>
        </div>
        <NewCourseDialog
          open={newCourseOpen}
          onOpenChange={setNewCourseOpen}
          disabled={isPending}
          onSubmit={(fd) => {
            setNewCourseOpen(false);
            runAction(() => createCourse(fd), {
              loading: "Creating course…",
              success: "Course created",
              description: "You can add sections below.",
            });
          }}
        />
      </header>

      {initialCourses.length === 0 ? (
        <div className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-12 text-sm">
          No courses yet. Click{" "}
          <strong className="mx-1">New course</strong> to add one.
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {initialCourses.map((c) => (
            <li key={c.id}>
              <CourseCard
                course={c}
                disabled={isPending}
                runAction={runAction}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NewCourseDialog({
  open,
  onOpenChange,
  disabled,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  disabled: boolean;
  onSubmit: (fd: FormData) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <Button>
            <PlusIcon />
            New course
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a course</DialogTitle>
          <DialogDescription>
            Course code is unique per faculty account.
          </DialogDescription>
        </DialogHeader>
        <form
          action={(fd: FormData) => onSubmit(fd)}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-course-code">Code</Label>
            <Input
              id="new-course-code"
              name="code"
              placeholder="CS301"
              required
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="new-course-name">Name</Label>
            <Input
              id="new-course-name"
              name="name"
              placeholder="Operating Systems"
              required
            />
          </div>
          <DialogFooter>
            <DialogClose variant="ghost">Cancel</DialogClose>
            <Button type="submit" disabled={disabled}>
              Create course
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function CourseCard({
  course,
  disabled,
  runAction,
}: {
  course: CourseWithSections;
  disabled: boolean;
  runAction: RunAction;
}) {
  const [editOpen, setEditOpen] = useState(false);
  const [addSectionOpen, setAddSectionOpen] = useState(false);

  return (
    <Card>
      <CardHeader className="border-b">
        <CardTitle className="flex items-baseline gap-2">
          <span className="text-muted-foreground font-mono">
            {course.code}
          </span>
          <span>{course.name}</span>
        </CardTitle>
        <CardAction className="flex gap-1">
          <EditCourseDialog
            open={editOpen}
            onOpenChange={setEditOpen}
            course={course}
            disabled={disabled}
            onSubmit={(fd) => {
              setEditOpen(false);
              runAction(() => updateCourse(course.id, fd), {
                loading: "Saving course…",
                success: "Course updated",
              });
            }}
          />
          <DeleteCourseButton
            courseId={course.id}
            courseName={course.name}
            disabled={disabled}
            runAction={runAction}
          />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground text-xs font-medium uppercase">
              Sections
            </span>
            <AddSectionDialog
              open={addSectionOpen}
              onOpenChange={setAddSectionOpen}
              courseCode={course.code}
              disabled={disabled}
              onSubmit={(fd) => {
                setAddSectionOpen(false);
                runAction(() => createSection(course.id, fd), {
                  loading: "Adding section…",
                  success: "Section added",
                });
              }}
            />
          </div>
          {course.sections.length === 0 ? (
            <span className="text-muted-foreground text-sm">
              No sections yet.
            </span>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {course.sections.map((s) => (
                <li
                  key={s.id}
                  className="bg-muted/60 flex items-center gap-1 rounded-md px-2 py-1 text-sm"
                >
                  <span>{s.name}</span>
                  <DeleteSectionButton
                    sectionId={s.id}
                    sectionName={s.name}
                    disabled={disabled}
                    runAction={runAction}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function EditCourseDialog({
  open,
  onOpenChange,
  course,
  disabled,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  course: CourseWithSections;
  disabled: boolean;
  onSubmit: (fd: FormData) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Edit course ${course.code}`}
          >
            <PencilSimpleIcon />
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit course</DialogTitle>
          <DialogDescription>
            Rename or re-code <strong>{course.code}</strong>.
          </DialogDescription>
        </DialogHeader>
        <form
          action={(fd: FormData) => onSubmit(fd)}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-code-${course.id}`}>Code</Label>
            <Input
              id={`edit-code-${course.id}`}
              name="code"
              defaultValue={course.code}
              required
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`edit-name-${course.id}`}>Name</Label>
            <Input
              id={`edit-name-${course.id}`}
              name="name"
              defaultValue={course.name}
              required
            />
          </div>
          <DialogFooter>
            <DialogClose variant="ghost">Cancel</DialogClose>
            <Button type="submit" disabled={disabled}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AddSectionDialog({
  open,
  onOpenChange,
  courseCode,
  disabled,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  courseCode: string;
  disabled: boolean;
  onSubmit: (fd: FormData) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <Button variant="outline" size="xs">
            <PlusIcon />
            Add section
          </Button>
        }
      />
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Add section to {courseCode}</DialogTitle>
          <DialogDescription>
            Section names are unique per course (e.g. <em>BSIT 3A</em>).
          </DialogDescription>
        </DialogHeader>
        <form
          action={(fd: FormData) => onSubmit(fd)}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`new-section-${courseCode}`}>Section name</Label>
            <Input
              id={`new-section-${courseCode}`}
              name="name"
              placeholder="BSIT 3A"
              required
              autoFocus
            />
          </div>
          <DialogFooter>
            <DialogClose variant="ghost">Cancel</DialogClose>
            <Button type="submit" disabled={disabled}>
              Add section
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteCourseButton({
  courseId,
  courseName,
  disabled,
  runAction,
}: {
  courseId: string;
  courseName: string;
  disabled: boolean;
  runAction: RunAction;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={
          <Button variant="ghost" size="icon-sm" aria-label="Delete course">
            <TrashIcon />
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete course?</AlertDialogTitle>
          <AlertDialogDescription>
            <>
              This permanently deletes <strong>{courseName}</strong> and all of
              its sections, students, sessions, and attendance records.
            </>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={disabled}
            variant="destructive"
            onClick={() =>
              runAction(() => deleteCourse(courseId), {
                loading: "Deleting course…",
                success: "Course deleted",
                description:
                  "All sections and student entries were removed.",
              })
            }
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function DeleteSectionButton({
  sectionId,
  sectionName,
  disabled,
  runAction,
}: {
  sectionId: string;
  sectionName: string;
  disabled: boolean;
  runAction: RunAction;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={`Delete section ${sectionName}`}
          >
            <TrashIcon />
          </Button>
        }
      />
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete section?</AlertDialogTitle>
          <AlertDialogDescription>
            <>
              This deletes <strong>{sectionName}</strong> and its students. Past
              attendance records remain in the database but you won&apos;t be
              able to start new sessions against this section.
            </>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            disabled={disabled}
            variant="destructive"
            onClick={() =>
              runAction(() => deleteSection(sectionId), {
                loading: "Deleting section…",
                success: "Section deleted",
              })
            }
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
