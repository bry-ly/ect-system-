"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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
import { PlusIcon, ArrowRightIcon } from "@phosphor-icons/react";
import {
  type SectionOption,
  type SessionListItem,
  createAttendanceSession,
} from "./actions";
import { StatusBadge } from "./status-badge";
import { formatDateTime } from "@/lib/format";
import { toastAction } from "@/lib/toast";

export default function SessionsClient({
  sessions,
  sections,
}: {
  sessions: SessionListItem[];
  sections: SectionOption[];
}) {
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const router = useRouter();

  function handleCreate(fd: FormData) {
    setOpen(false);
    startTransition(async () => {
      const res = await toastAction(() => createAttendanceSession(fd), {
        loading: "Creating session…",
        success: "Session created",
        description: {
          success: "Opening the session page…",
        },
      });
      if (res.ok) router.push(`/admin/sessions/${res.data.id}`);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col items-start gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Sessions</h1>
          <p className="text-muted-foreground text-sm">
            Create time-windowed attendance sessions. Each session gets a
            static QR code and shareable link.
          </p>
        </div>
        {sections.length >= 0 && (
          <NewSessionDialog
            open={open}
            onOpenChange={setOpen}
            sections={sections}
            disabled={isPending}
            onSubmit={handleCreate}
          />
        )}
      </header>

      {sections.length === 0 ? (
        <div className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-12 text-sm">
          You have no sections yet.{" "}
          <Link href="/admin/courses" className="text-primary ml-1 underline">
            Create a course and section first
          </Link>
          .
        </div>
      ) : sessions.length === 0 ? (
        <div className="text-muted-foreground flex flex-1 items-center justify-center rounded-md border border-dashed p-12 text-sm">
          No sessions yet. Click{" "}
          <strong className="mx-1">New session</strong> to create one.
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {sessions.map((s) => (
            <li key={s.id}>
              <SessionRow session={s} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NewSessionDialog({
  open,
  onOpenChange,
  sections,
  disabled,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  sections: SectionOption[];
  disabled: boolean;
  onSubmit: (fd: FormData) => void;
}) {
  const now = new Date();
  now.setSeconds(0, 0);

  const [duration, setDuration] = useState<number | null>(60);
  const [startVal, setStartVal] = useState(() => toLocalInputValue(now));
  const [endVal, setEndVal] = useState(() =>
    toLocalInputValue(new Date(now.getTime() + 60 * 60_000))
  );

  function handleDuration(mins: number) {
    setDuration(mins);
    const s = new Date(startVal);
    if (!isNaN(s.getTime())) {
      setEndVal(toLocalInputValue(new Date(s.getTime() + mins * 60_000)));
    }
  }

  function handleStartChange(val: string) {
    setStartVal(val);
    if (duration) {
      const s = new Date(val);
      if (!isNaN(s.getTime())) {
        setEndVal(toLocalInputValue(new Date(s.getTime() + duration * 60_000)));
      }
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger
        render={
          <Button>
            <PlusIcon />
            New session
          </Button>
        }
      />
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>New attendance session</DialogTitle>
          <DialogDescription>
            Students can submit between start and end. You can extend or close
            early from the session page.
          </DialogDescription>
        </DialogHeader>
        <form
          action={(fd: FormData) => onSubmit(fd)}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="session-title">Title</Label>
            <Input
              id="session-title"
              name="title"
              placeholder="Lecture 5 — Scheduling"
              required
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="session-sectionId">Section <span className="text-muted-foreground font-normal">(optional)</span></Label>
            <select
              id="session-sectionId"
              name="sectionId"
              defaultValue=""
              className="border-input bg-background focus:border-ring focus:ring-ring/50 h-8 rounded-md border px-2.5 text-xs outline-none focus:ring-1"
            >
              <option value="">No section — open to all</option>
              {sections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>
                  {s.courseCode} — {s.courseName} / {s.sectionName}
                </option>
              ))}
            </select>
            <span className="text-muted-foreground text-[10px]">
              Leave blank for a flexible session. Students will self-report their details.
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="session-startsAt">Starts at</Label>
            <Input
              id="session-startsAt"
              name="startsAt"
              type="datetime-local"
              value={startVal}
              onChange={(e) => handleStartChange(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="session-endsAt">Ends at</Label>
            <Input
              id="session-endsAt"
              name="endsAt"
              type="datetime-local"
              value={endVal}
              onChange={(e) => {
                setEndVal(e.target.value);
                setDuration(null);
              }}
              required
            />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-xs font-medium">Quick duration</span>
            <div className="flex flex-wrap gap-1.5">
              {[15, 30, 45, 60, 90, 120].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleDuration(mins)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    duration === mins
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-input text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {mins < 60 ? `${mins}m` : `${mins / 60}h${mins % 60 ? ` ${mins % 60}m` : ""}`}
                </button>
              ))}
            </div>
          </div>
          <DialogFooter className="sm:col-span-2">
            <DialogClose variant="ghost">Cancel</DialogClose>
            <Button type="submit" disabled={disabled}>
              <PlusIcon />
              Create session
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SessionRow({ session }: { session: SessionListItem }) {
  return (
    <Card size="sm">
      <CardHeader className="border-b">
        <CardTitle className="flex flex-wrap items-baseline gap-2">
          <span>{session.title}</span>
          <StatusBadge status={session.effectiveStatus} />
        </CardTitle>
        <CardDescription>
          {[session.courseCode, session.sectionName].filter(Boolean).join(" · ")}
          {(session.courseCode || session.sectionName) && " · "}
          {formatDateTime(session.startsAt)} –{" "}
          {formatDateTime(session.endsAt, { timeOnly: true })}
        </CardDescription>
        <CardAction>
          <Link href={`/admin/sessions/${session.id}`}>
            <Button variant="outline" size="sm">
              Open <ArrowRightIcon />
            </Button>
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-3 text-xs">
          <Badge variant="outline">
            {session.submissionCount} submission
            {session.submissionCount === 1 ? "" : "s"}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

function toLocalInputValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const yyyy = d.getFullYear();
  const mm = pad(d.getMonth() + 1);
  const dd = pad(d.getDate());
  const hh = pad(d.getHours());
  const mi = pad(d.getMinutes());
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
}
