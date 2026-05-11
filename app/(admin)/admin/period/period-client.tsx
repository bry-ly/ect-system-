"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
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
import { PlusIcon } from "@phosphor-icons/react";
import { toastAction } from "@/lib/toast";
import { formatDateTime } from "@/lib/format";
import {
  activatePeriod,
  clearActivePeriod,
  upsertPeriod,
} from "./actions";
import type { AcademicPeriod, Term } from "@/db/schema";

const TERMS: Term[] = ["prelim", "midterm", "finals"];

function toDateInputValue(d: Date): string {
  // yyyy-mm-dd for <input type="date">
  const iso = d.toISOString();
  return iso.slice(0, 10);
}

export default function PeriodClient({
  periods,
  active,
  computedLabel,
}: {
  periods: AcademicPeriod[];
  active: { label: string; source: "db" | "computed" };
  computedLabel: string;
}) {
  const router = useRouter();

  async function handleActivate(id: string) {
    await toastAction(() => activatePeriod(id), {
      loading: "Activating period…",
      success: "Period activated",
    });
    router.refresh();
  }

  async function handleClear() {
    await toastAction(() => clearActivePeriod(), {
      loading: "Clearing active period…",
      success: "Active period cleared",
      description: {
        success: "System will fall back to the date-derived period.",
      },
    });
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold">Academic period</h1>
        <p className="text-muted-foreground text-sm">
          Pin which semester and grading period the system is currently in.
          When none is pinned, the period is derived from today&apos;s date.
        </p>
      </header>

      <section className="border-border flex flex-col gap-2 rounded-md border p-4">
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-xs uppercase tracking-[0.15em]">
            Currently active
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold">{active.label}</span>
            <Badge variant={active.source === "db" ? "default" : "secondary"}>
              {active.source === "db" ? "pinned" : "computed from date"}
            </Badge>
          </div>
          {active.source === "computed" && (
            <span className="text-muted-foreground text-xs">
              No row is pinned. Today&apos;s date maps to {computedLabel}.
            </span>
          )}
        </div>
        {active.source === "db" && (
          <div>
            <Button variant="outline" onClick={handleClear} className="mt-1">
              Clear pin
            </Button>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-sm font-semibold">Saved periods</h2>
          <NewPeriodDialog />
        </div>

        <div className="border-border overflow-x-auto rounded-md border">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-xs uppercase tracking-wider">
              <tr>
                <th className="px-4 py-2 text-left font-medium">Period</th>
                <th className="px-4 py-2 text-left font-medium">Window</th>
                <th className="px-4 py-2 text-left font-medium">Status</th>
                <th className="px-4 py-2 text-right font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {periods.length === 0 && (
                <tr>
                  <td
                    colSpan={4}
                    className="text-muted-foreground px-4 py-8 text-center text-sm"
                  >
                    No periods saved. The system uses the date-derived
                    fallback.
                  </td>
                </tr>
              )}
              {periods.map((p) => {
                const semLabel = p.semester === 1 ? "1st sem" : "2nd sem";
                const termLabel =
                  p.term.charAt(0).toUpperCase() + p.term.slice(1);
                return (
                  <tr
                    key={p.id}
                    className="border-border/60 border-t align-middle"
                  >
                    <td className="px-4 py-3">
                      <span className="font-medium">
                        {semLabel} {p.academicYear}
                      </span>
                      <span className="text-muted-foreground ml-1 text-xs">
                        · {termLabel}
                      </span>
                    </td>
                    <td className="text-muted-foreground px-4 py-3 text-xs">
                      {formatDateTime(p.startsAt, { dateOnly: true })} –{" "}
                      {formatDateTime(p.endsAt, { dateOnly: true })}
                    </td>
                    <td className="px-4 py-3">
                      {p.isActive ? (
                        <Badge>Active</Badge>
                      ) : (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!p.isActive && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleActivate(p.id)}
                        >
                          Activate
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function NewPeriodDialog() {
  const router = useRouter();
  const today = new Date();
  const in30 = new Date(today);
  in30.setDate(in30.getDate() + 30);

  const currentYear = today.getFullYear();
  const defaultYear =
    today.getMonth() + 1 >= 7
      ? `${currentYear}-${currentYear + 1}`
      : `${currentYear - 1}-${currentYear}`;

  const [open, setOpen] = useState(false);
  const [academicYear, setAcademicYear] = useState(defaultYear);
  const [semester, setSemester] = useState<"1" | "2">(
    today.getMonth() + 1 >= 7 ? "1" : "2"
  );
  const [term, setTerm] = useState<Term>("prelim");
  const [startsAt, setStartsAt] = useState(toDateInputValue(today));
  const [endsAt, setEndsAt] = useState(toDateInputValue(in30));
  const [activate, setActivate] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    const result = await toastAction(
      () =>
        upsertPeriod({
          academicYear,
          semester,
          term,
          startsAt,
          endsAt,
          activate,
        }),
      {
        loading: "Saving period…",
        success: "Period saved",
      }
    );
    setSubmitting(false);
    if (result.ok) {
      setOpen(false);
      router.refresh();
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button>
            <PlusIcon />
            Add period
          </Button>
        }
      />
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Add or update a period</DialogTitle>
          <DialogDescription>
            Periods are matched by (academic year, semester, term). Saving
            with the same three values updates the existing row.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-medium">Academic year</span>
            <input
              type="text"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2025-2026"
              required
              pattern="\d{4}-\d{4}"
              className="border-border bg-background focus-visible:ring-ring h-9 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium">Semester</span>
              <select
                value={semester}
                onChange={(e) => setSemester(e.target.value as "1" | "2")}
                className="border-border bg-background focus-visible:ring-ring h-9 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
              >
                <option value="1">1st sem</option>
                <option value="2">2nd sem</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium">Term</span>
              <select
                value={term}
                onChange={(e) => setTerm(e.target.value as Term)}
                className="border-border bg-background focus-visible:ring-ring h-9 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
              >
                {TERMS.map((t) => (
                  <option key={t} value={t}>
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium">Starts</span>
              <input
                type="date"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                required
                className="border-border bg-background focus-visible:ring-ring h-9 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium">Ends</span>
              <input
                type="date"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                required
                className="border-border bg-background focus-visible:ring-ring h-9 rounded-md border px-3 text-sm focus-visible:ring-2 focus-visible:outline-none"
              />
            </label>
          </div>

          <label className="mt-1 flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={activate}
              onChange={(e) => setActivate(e.target.checked)}
            />
            Mark this period active (deactivates any other active period)
          </label>

          <DialogFooter className="mt-2">
            <DialogClose>Cancel</DialogClose>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving…" : "Save period"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
