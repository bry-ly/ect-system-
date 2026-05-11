"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import QRCode from "react-qr-code";
import { gooeyToast } from "goey-toast";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ArrowLeftIcon,
  CopyIcon,
  CheckIcon,
  PlayIcon,
  StopIcon,
  PrinterIcon,
  DownloadSimpleIcon,
  ClockIcon,
} from "@phosphor-icons/react";
import {
  type SessionDetail,
  closeSessionNow,
  openSessionNow,
  extendSession,
} from "../actions";
import { StatusBadge } from "../status-badge";
import { formatDateTime } from "@/lib/format";
import { toastAction } from "@/lib/toast";
import LiveAttendanceList from "./live-attendance-list";

export default function SessionDetailClient({
  session,
  shareUrl,
}: {
  session: SessionDetail;
  shareUrl: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      gooeyToast.success("Link copied", {
        description: shareUrl,
        action: {
          label: "Open",
          onClick: () => window.open(shareUrl, "_blank"),
          successLabel: "Opened",
        },
      });
    } catch {
      gooeyToast.error("Could not copy link", {
        description:
          "Copy the URL from the field below, or use the QR code instead.",
      });
    }
  }

  function doOpen() {
    startTransition(async () => {
      await toastAction(() => openSessionNow(session.id), {
        loading: "Opening session…",
        success: "Session is open",
        description: {
          success: "Students can now submit attendance.",
        },
      });
    });
  }

  function doClose() {
    startTransition(async () => {
      await toastAction(() => closeSessionNow(session.id), {
        loading: "Closing session…",
        success: "Session closed",
        description: {
          success: "New submissions are no longer accepted.",
        },
      });
    });
  }

  function doExtend(minutes: number) {
    startTransition(async () => {
      await toastAction(() => extendSession(session.id, minutes), {
        loading: "Extending session…",
        success: `Extended by ${minutes} minutes`,
        description: {
          success: "Students can continue submitting.",
        },
      });
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <Link
          href="/admin/sessions"
          className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs"
        >
          <ArrowLeftIcon /> All sessions
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{session.title}</h1>
          <StatusBadge status={session.effectiveStatus} />
        </div>
        <p className="text-muted-foreground text-sm">
          {[session.courseCode, session.sectionName].filter(Boolean).join(" · ")}
          {(session.courseCode || session.sectionName) && " · "}
          {formatDateTime(session.startsAt)} –{" "}
          {formatDateTime(session.endsAt, { timeOnly: true })}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader className="border-b">
            <CardTitle>Student link</CardTitle>
            <CardDescription>
              Share this URL or QR code with students. One submission per
              student number per session.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4">
            <div className="bg-white p-4">
              <QRCode value={shareUrl} size={220} />
            </div>
            <div className="flex w-full items-center gap-2">
              <code className="bg-muted flex-1 overflow-hidden rounded-md px-2 py-1.5 text-xs break-all">
                {shareUrl}
              </code>
              <Button
                variant="outline"
                size="sm"
                onClick={copyLink}
                aria-label="Copy link"
              >
                {copied ? <CheckIcon /> : <CopyIcon />}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                aria-label="Print QR"
              >
                <PrinterIcon />
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b">
            <CardTitle>Controls</CardTitle>
            <CardDescription>
              Manage session timing — open early, close immediately, or extend
              the deadline.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={doOpen}
                disabled={
                  isPending || session.effectiveStatus === "open"
                }
              >
                <PlayIcon /> Open now
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={doClose}
                disabled={
                  isPending || session.effectiveStatus === "closed"
                }
              >
                <StopIcon /> Close now
              </Button>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium">Extend time</span>
              <div className="flex flex-wrap gap-1.5">
                {[5, 10, 15, 30].map((min) => (
                  <Button
                    key={min}
                    variant="outline"
                    size="sm"
                    disabled={isPending}
                    onClick={() => doExtend(min)}
                  >
                    <ClockIcon /> +{min}m
                  </Button>
                ))}
              </div>
              <p className="text-muted-foreground text-[10px]">
                Extends from the current end time (or from now if already
                passed). Also re-opens a closed session.
              </p>
            </div>

            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
              <dt className="text-muted-foreground">Scheduled start</dt>
              <dd>{formatDateTime(session.startsAt)}</dd>
              <dt className="text-muted-foreground">Scheduled end</dt>
              <dd>{formatDateTime(session.endsAt)}</dd>
              {session.manualOpenedAt && (
                <>
                  <dt className="text-muted-foreground">Manually opened at</dt>
                  <dd>{formatDateTime(session.manualOpenedAt)}</dd>
                </>
              )}
              {session.manualClosedAt && (
                <>
                  <dt className="text-muted-foreground">Manually closed at</dt>
                  <dd>{formatDateTime(session.manualClosedAt)}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Submissions</dt>
              <dd>{session.submissionCount}</dd>
            </dl>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="border-b">
          <CardTitle>Attendance</CardTitle>
          <CardDescription>
            Updates live as students submit.
          </CardDescription>
          <CardAction>
            <a href={`/api/sessions/${session.id}/export`} download>
              <Button variant="outline" size="sm">
                <DownloadSimpleIcon />
                Download CSV
              </Button>
            </a>
          </CardAction>
        </CardHeader>
        <CardContent>
          <LiveAttendanceList sessionId={session.id} />
        </CardContent>
      </Card>
    </div>
  );
}
