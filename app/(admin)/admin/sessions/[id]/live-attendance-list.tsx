"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  SealCheckIcon,
  UserIcon,
  MapPinIcon,
} from "@phosphor-icons/react";
import { formatDateTime } from "@/lib/format";

export type LiveSubmission = {
  id: string;
  sessionId: string;
  studentNumber: string;
  fullName: string;
  section: string;
  course: string;
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  address: string | null;
  verified: boolean;
  submittedAt: string; // ISO
};

export default function LiveAttendanceList({
  sessionId,
}: {
  sessionId: string;
}) {
  const [rows, setRows] = useState<LiveSubmission[]>([]);
  const [status, setStatus] = useState<"connecting" | "live" | "disconnected">(
    "connecting"
  );

  useEffect(() => {
    const es = new EventSource(`/api/sessions/${sessionId}/stream`);

    es.addEventListener("open", () => setStatus("live"));

    es.addEventListener("snapshot", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as LiveSubmission[];
        setRows(data);
      } catch {
        // ignore
      }
    });

    es.addEventListener("submission", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as LiveSubmission;
        setRows((prev) => {
          // Dedupe by id in case the snapshot raced a live event.
          if (prev.some((r) => r.id === data.id)) return prev;
          return [...prev, data];
        });
      } catch {
        // ignore
      }
    });

    es.addEventListener("update", (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as LiveSubmission;
        setRows((prev) =>
          prev.map((r) => (r.id === data.id ? { ...r, ...data } : r))
        );
      } catch {
        // ignore
      }
    });

    es.addEventListener("error", () => {
      setStatus("disconnected");
      // Let the browser auto-reconnect; EventSource does this by default.
    });

    return () => {
      es.close();
    };
  }, [sessionId]);

  return (
    <div
      className="flex flex-col gap-2"
      aria-live="polite"
      aria-label="Live attendance list"
    >
      <div className="flex items-center justify-between">
        <span className="text-muted-foreground text-xs">
          {rows.length} submission{rows.length === 1 ? "" : "s"}
        </span>
        <ConnectionDot status={status} />
      </div>
      {rows.length === 0 ? (
        <div className="text-muted-foreground rounded-md border border-dashed p-8 text-center text-sm">
          Waiting for the first submission…
        </div>
      ) : (
        <ul className="flex flex-col divide-y border-y text-sm">
          {rows
            .slice()
            .sort(
              (a, b) =>
                new Date(b.submittedAt).getTime() -
                new Date(a.submittedAt).getTime()
            )
            .map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <UserIcon className="text-muted-foreground size-4 shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{r.fullName}</span>
                    {r.verified && (
                      <SealCheckIcon
                        weight="fill"
                        className="size-4 shrink-0 text-green-600 dark:text-green-400"
                        aria-label="Verified against class list"
                      />
                    )}
                  </div>
                  <div className="text-muted-foreground flex items-center gap-2 text-xs">
                    <span className="font-mono">{r.studentNumber}</span>
                    <span>·</span>
                    <span>{formatDateTime(new Date(r.submittedAt), { timeOnly: true })}</span>
                  </div>
                  <div className="text-muted-foreground flex items-center gap-1 text-xs">
                    <MapPinIcon className="size-3 shrink-0" />
                    {r.address ? (
                      <span className="truncate">{r.address}</span>
                    ) : (
                      <a
                        href={`https://www.google.com/maps?q=${r.lat},${r.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-primary truncate underline"
                      >
                        {r.lat.toFixed(5)}, {r.lng.toFixed(5)}
                      </a>
                    )}
                  </div>
                </div>
                <Badge variant={r.verified ? "default" : "outline"}>
                  {r.verified ? "verified" : "unverified"}
                </Badge>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

function ConnectionDot({
  status,
}: {
  status: "connecting" | "live" | "disconnected";
}) {
  const color =
    status === "live"
      ? "bg-green-500"
      : status === "connecting"
      ? "bg-yellow-500"
      : "bg-destructive";
  const label =
    status === "live"
      ? "Live"
      : status === "connecting"
      ? "Connecting…"
      : "Reconnecting…";
  return (
    <span
      className="text-muted-foreground inline-flex items-center gap-1.5 text-xs"
      aria-live="polite"
    >
      <span
        className={`inline-block size-2 animate-pulse rounded-full ${color}`}
        aria-hidden
      />
      {label}
    </span>
  );
}
