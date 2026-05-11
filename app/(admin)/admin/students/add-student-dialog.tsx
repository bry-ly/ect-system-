"use client";

import { useMemo, useState, useTransition } from "react";
import { gooeyToast } from "goey-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  UploadSimpleIcon,
  WarningIcon,
  CheckCircleIcon,
  PlusIcon,
} from "@phosphor-icons/react";
import {
  type SectionForRoster,
  type UploadResult,
  uploadRoster,
} from "./actions";
import { parseRosterCsv } from "./parse";

type Tab = "form" | "csv";

export function AddStudentDialog({
  sections,
  trigger,
}: {
  sections: SectionForRoster[];
  trigger: React.ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("form");
  const [sectionId, setSectionId] = useState<string>(
    sections[0]?.sectionId ?? ""
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Add students</DialogTitle>
          <DialogDescription>
            Add one student at a time, or upload a CSV to import in bulk.
          </DialogDescription>
        </DialogHeader>

        <div className="bg-muted inline-flex w-fit rounded-md p-1">
          <button
            type="button"
            onClick={() => setTab("form")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === "form"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <PlusIcon className="size-3.5" />
            Form
          </button>
          <button
            type="button"
            onClick={() => setTab("csv")}
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === "csv"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <UploadSimpleIcon className="size-3.5" />
            CSV Upload
          </button>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="dialog-section">Section</Label>
            <select
              id="dialog-section"
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="border-input bg-background focus:border-ring focus:ring-ring/50 h-8 rounded-md border px-2.5 text-xs outline-none focus:ring-1"
            >
              {sections.map((s) => (
                <option key={s.sectionId} value={s.sectionId}>
                  {s.courseCode} — {s.sectionName} ({s.rosterCount})
                </option>
              ))}
            </select>
          </div>

          {tab === "form" ? (
            <ManualForm sectionId={sectionId} onSuccess={() => setOpen(false)} />
          ) : (
            <CsvUpload sectionId={sectionId} onSuccess={() => setOpen(false)} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ManualForm({
  sectionId,
  onSuccess,
}: {
  sectionId: string;
  onSuccess: () => void;
}) {
  const [studentNumber, setStudentNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [isPending, startTransition] = useTransition();

  const canSubmit =
    sectionId &&
    studentNumber.trim().length >= 3 &&
    fullName.trim().length >= 2 &&
    email.trim().includes("@") &&
    !isPending;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;

    const csv = `studentNumber,fullName,email\n${studentNumber.trim()},${fullName.trim()},${email.trim()}`;

    startTransition(async () => {
      const run = uploadRoster(sectionId, csv).then((r) => {
        if (!r.ok) throw new Error(r.error);
        return r;
      });

      gooeyToast.promise(run, {
        loading: "Adding student…",
        success: "Student added",
        error: (err) => (err instanceof Error ? err.message : "Failed"),
      });

      try {
        await run;
        setStudentNumber("");
        setFullName("");
        setEmail("");
        onSuccess();
      } catch {
        // already toasted
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="d-student-number">Student number</Label>
          <input
            id="d-student-number"
            type="text"
            value={studentNumber}
            onChange={(e) => setStudentNumber(e.target.value)}
            placeholder="2023-00001"
            required
            minLength={3}
            className="border-input bg-background focus:border-ring focus:ring-ring/50 h-8 rounded-md border px-2.5 text-xs outline-none focus:ring-1"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="d-full-name">Full name</Label>
          <input
            id="d-full-name"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Juan Dela Cruz"
            required
            minLength={2}
            className="border-input bg-background focus:border-ring focus:ring-ring/50 h-8 rounded-md border px-2.5 text-xs outline-none focus:ring-1"
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="d-student-email">Email</Label>
        <input
          id="d-student-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="juan@example.edu"
          required
          className="border-input bg-background focus:border-ring focus:ring-ring/50 h-8 rounded-md border px-2.5 text-xs outline-none focus:ring-1"
        />
      </div>
      <div className="flex justify-end pt-1">
        <Button type="submit" disabled={!canSubmit} size="sm">
          <PlusIcon />
          {isPending ? "Adding…" : "Add student"}
        </Button>
      </div>
    </form>
  );
}

function CsvUpload({
  sectionId,
  onSuccess,
}: {
  sectionId: string;
  onSuccess: () => void;
}) {
  const [csvText, setCsvText] = useState("");
  const [result, setResult] = useState<UploadResult | null>(null);
  const [isPending, startTransition] = useTransition();

  const preview = useMemo(() => {
    if (!csvText.trim()) return null;
    return parseRosterCsv(csvText);
  }, [csvText]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setResult(null);
  }

  function handleUpload() {
    if (!sectionId || !csvText.trim()) return;
    setResult(null);
    startTransition(async () => {
      const run = uploadRoster(sectionId, csvText).then((r) => {
        setResult(r);
        if (!r.ok) throw new Error(r.error);
        return r;
      });

      gooeyToast.promise(run, {
        loading: "Uploading students…",
        success: (r) => {
          if (!r.ok) return "Upload complete";
          return `${r.added + r.updated} students processed`;
        },
        error: (err) => (err instanceof Error ? err.message : "Upload failed"),
      });

      try {
        await run;
        onSuccess();
      } catch {
        // already toasted
      }
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground text-xs">
        Required columns:{" "}
        <code className="bg-muted rounded px-1 py-0.5">
          studentNumber,fullName,email
        </code>
      </p>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="d-csv-file">CSV file</Label>
        <input
          id="d-csv-file"
          type="file"
          accept=".csv,text/csv"
          onChange={handleFile}
          className="text-xs"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="d-csv-text">Or paste CSV</Label>
        <textarea
          id="d-csv-text"
          value={csvText}
          onChange={(e) => {
            setCsvText(e.target.value);
            setResult(null);
          }}
          placeholder={`studentNumber,fullName,email\n2023-001,Juan Dela Cruz,juan@example.edu`}
          rows={6}
          className="border-input bg-background focus:border-ring focus:ring-ring/50 rounded-md border p-2 font-mono text-xs outline-none focus:ring-1"
        />
      </div>

      {preview && (
        <div className="text-muted-foreground text-xs">
          {preview.rows.length} valid · {preview.rejected.length} rejected
          {preview.rejected.length > 0 && (
            <ul className="mt-1 max-h-24 overflow-auto">
              {preview.rejected.slice(0, 5).map((rej, i) => (
                <li key={i} className="text-destructive flex items-start gap-1">
                  <WarningIcon className="mt-0.5 shrink-0 size-3" />
                  <span>Line {rej.lineNumber}: {rej.reason}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {result && result.ok && (
        <div className="flex items-center gap-1.5 text-xs text-green-600">
          <CheckCircleIcon className="size-3.5" />
          {result.added} added · {result.updated} updated · {result.rejected.length} rejected
        </div>
      )}

      <div className="flex justify-end">
        <Button
          onClick={handleUpload}
          disabled={
            isPending ||
            !sectionId ||
            !csvText.trim() ||
            (preview?.rows.length ?? 0) === 0
          }
          size="sm"
        >
          <UploadSimpleIcon />
          {isPending ? "Uploading…" : "Upload"}
        </Button>
      </div>
    </div>
  );
}
