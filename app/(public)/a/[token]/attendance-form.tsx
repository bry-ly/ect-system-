"use client";

import { useState, useEffect } from "react";
import { gooeyToast } from "goey-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CheckCircleIcon,
  MapPinIcon,
  GoogleLogoIcon,
  SealCheckIcon,
} from "@phosphor-icons/react";
import { authClient } from "@/lib/auth-client";

type Coords = {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
};

type Status =
  | { kind: "idle" }
  | { kind: "getting-location"; best: Coords | null }
  | { kind: "submitting"; coords: Coords }
  | { kind: "success"; coords: Coords }
  | { kind: "error"; message: string };

export type SignedInStudent = {
  email: string;
  name: string;
  image: string | null;
  matchedStudentNumber: string | null;
  matchedFullName: string | null;
};

// Tunable thresholds for the location capture loop.
// GOOD = accept immediately; ACCEPTABLE = accept after soft timeout.
// Hard timeout abandons the watch and uses whatever we have (or errors).
const GOOD_ACCURACY_METERS = 30;
const ACCEPTABLE_ACCURACY_METERS = 200;
const SOFT_TIMEOUT_MS = 12_000;
const HARD_TIMEOUT_MS = 25_000;

export default function AttendanceForm({
  token,
  course,
  section,
  signedIn,
}: {
  token: string;
  course: string;
  section: string;
  signedIn: SignedInStudent | null;
}) {
  const matched = !!signedIn?.matchedStudentNumber;
  const [studentNumber, setStudentNumber] = useState(
    signedIn?.matchedStudentNumber ?? ""
  );
  const [fullName, setFullName] = useState(
    signedIn?.matchedFullName ?? signedIn?.name ?? ""
  );
  const [courseInput, setCourseInput] = useState("");
  const [sectionInput, setSectionInput] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!navigator.geolocation) {
      setStatus({
        kind: "error",
        message:
          "This device does not expose GPS. Open in a mobile browser with location enabled.",
      });
      return;
    }
    if (!isSecureContext()) {
      setStatus({
        kind: "error",
        message:
          "Location requires HTTPS or localhost. Ask your instructor for a secure link.",
      });
      return;
    }

    // Single morphing toast for the whole flow (locating → submitting →
    // done). Using update() so the user sees accuracy refine in place
    // instead of a flood of transient toasts.
    const toastId = gooeyToast("Locating…", {
      description: "Waiting for the first GPS fix.",
      icon: <MapPinIcon weight="fill" />,
      duration: 60_000, // long; we'll dismiss/update on completion.
    });

    setStatus({ kind: "getting-location", best: null });
    let coords: Coords;
    try {
      coords = await getBestPosition((best) => {
        setStatus({ kind: "getting-location", best });
        const a = best.accuracyMeters;
        gooeyToast.update(toastId, {
          title:
            a !== null && a <= GOOD_ACCURACY_METERS
              ? `Good signal (±${Math.round(a)} m)`
              : a !== null
              ? `Refining… ±${Math.round(a)} m`
              : "Locating…",
          description:
            a !== null && a <= GOOD_ACCURACY_METERS
              ? "Submitting shortly…"
              : a !== null
              ? "Waiting for the GPS chip to settle."
              : "Step near a window if you are indoors.",
        });
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not get your location";
      setStatus({ kind: "error", message: msg });
      gooeyToast.update(toastId, {
        title: "Location failed",
        description: msg,
        type: "error",
      });
      return;
    }

    setStatus({ kind: "submitting", coords });
    gooeyToast.update(toastId, {
      title: "Submitting attendance…",
      description:
        coords.accuracyMeters !== null
          ? `Accuracy ±${Math.round(coords.accuracyMeters)} m`
          : undefined,
    });

    try {
      const res = await fetch("/api/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          token,
          studentNumber: studentNumber.trim(),
          fullName: fullName.trim(),
          section: section || sectionInput.trim(),
          course: course || courseInput.trim(),
          lat: coords.lat,
          lng: coords.lng,
          accuracyMeters: coords.accuracyMeters,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        verified?: boolean;
      };
      if (res.ok && json.ok) {
        setStatus({ kind: "success", coords });
        gooeyToast.update(toastId, {
          title: "Attendance recorded",
          description: json.verified
            ? "Verified against the class list."
            : coords.accuracyMeters !== null
            ? `Submitted with ±${Math.round(coords.accuracyMeters)} m accuracy.`
            : "You can close this page.",
          type: "success",
          icon: <CheckCircleIcon weight="fill" />,
        });
        return;
      }
      const message = json.error ?? `Submission failed (HTTP ${res.status})`;
      setStatus({ kind: "error", message });
      gooeyToast.update(toastId, {
        title: "Submission failed",
        description: message,
        type: "error",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error";
      setStatus({ kind: "error", message: msg });
      gooeyToast.update(toastId, {
        title: "Network error",
        description: msg,
        type: "error",
      });
    }
  }

  async function handleSignIn() {
    const callbackURL = `/a/${token}`;
    await authClient.signIn.social({ provider: "google", callbackURL });
  }

  if (status.kind === "success") {
    return (
      <div className="flex flex-col items-center gap-3 rounded-md border border-green-600/20 bg-green-500/5 p-6 text-center">
        <CheckCircleIcon
          weight="fill"
          className="size-12 text-green-600 dark:text-green-400"
        />
        <span className="text-lg font-medium">Attendance recorded</span>
        <span className="text-muted-foreground text-sm">
          {matched
            ? "Your submission is verified against the class list."
            : "You can close this page."}
        </span>
        {status.coords.accuracyMeters !== null && (
          <span className="text-muted-foreground text-xs">
            Location accuracy: ±{Math.round(status.coords.accuracyMeters)} m
          </span>
        )}
      </div>
    );
  }

  const busy =
    status.kind === "getting-location" || status.kind === "submitting";

  return (
    <div className="flex flex-col gap-4">
      <div className="text-muted-foreground flex items-center justify-between text-xs">
        <span>Current time</span>
        <LiveClock />
      </div>

      <SignInBanner
        signedIn={signedIn}
        matched={matched}
        onSignIn={handleSignIn}
      />

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="course">Course</Label>
          {course ? (
            <Input id="course" value={course} readOnly />
          ) : (
            <Input
              id="course"
              value={courseInput}
              onChange={(e) => setCourseInput(e.target.value)}
              placeholder="e.g. BSIT"
              required
              disabled={busy}
            />
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="section">Section</Label>
          {section ? (
            <Input id="section" value={section} readOnly />
          ) : (
            <Input
              id="section"
              value={sectionInput}
              onChange={(e) => setSectionInput(e.target.value)}
              placeholder="e.g. BSIT1A"
              required
              disabled={busy}
            />
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="studentNumber">Student number</Label>
          <Input
            id="studentNumber"
            name="studentNumber"
            required
            inputMode="text"
            autoComplete="off"
            value={studentNumber}
            onChange={(e) => setStudentNumber(e.target.value)}
            disabled={busy || matched}
            placeholder="e.g. 2023-00123"
          />
          {matched && (
            <span className="text-muted-foreground text-xs">
              Matched from class list — this field is locked.
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            name="fullName"
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={busy || matched}
            placeholder="Last, First MI."
          />
        </div>
        <LocationHint status={status} />
        <Button
          type="submit"
          disabled={busy || !studentNumber.trim() || !fullName.trim()}
          size="lg"
        >
          {status.kind === "getting-location"
            ? status.best
              ? `Refining location (±${Math.round(status.best.accuracyMeters ?? 0)} m)…`
              : "Getting location…"
            : status.kind === "submitting"
            ? "Submitting…"
            : "Submit attendance"}
        </Button>
        {status.kind === "error" && (
          <div className="text-destructive text-sm" role="alert">
            {status.message}
          </div>
        )}
      </form>
    </div>
  );
}

function LocationHint({ status }: { status: Status }) {
  if (status.kind === "getting-location") {
    const a = status.best?.accuracyMeters ?? null;
    return (
      <div
        className="text-muted-foreground flex items-start gap-2 text-xs"
        aria-live="polite"
      >
        <MapPinIcon className="mt-0.5 shrink-0" />
        <span>
          {a === null
            ? "Locating… waiting for the first GPS fix. Step near a window if you are indoors."
            : a <= GOOD_ACCURACY_METERS
            ? `Good signal (±${Math.round(a)} m). Submitting shortly…`
            : `Refining… current accuracy ±${Math.round(a)} m. Waiting for GPS to settle.`}
        </span>
      </div>
    );
  }
  return (
    <div className="text-muted-foreground flex items-start gap-2 text-xs">
      <MapPinIcon className="mt-0.5 shrink-0" />
      <span>
        Your location is captured once on submit. For best accuracy, enable
        GPS/location services and step near a window if you are indoors.
      </span>
    </div>
  );
}

function SignInBanner({
  signedIn,
  matched,
  onSignIn,
}: {
  signedIn: SignedInStudent | null;
  matched: boolean;
  onSignIn: () => void;
}) {
  if (!signedIn) {
    return (
      <div className="border-border flex flex-col gap-3 rounded-md border p-3 text-xs">
        <span className="text-muted-foreground">
          Optional: sign in with your school Google account to mark your
          attendance as verified against the class list.
        </span>
        <Button variant="outline" onClick={onSignIn} size="sm">
          <GoogleLogoIcon weight="bold" />
          Sign in with Google
        </Button>
      </div>
    );
  }
  if (matched) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-green-600/20 bg-green-500/5 p-3 text-xs">
        <SealCheckIcon
          weight="fill"
          className="size-5 shrink-0 text-green-600 dark:text-green-400"
        />
        <div className="flex flex-col">
          <span className="font-medium">
            Signed in as {signedIn.name || signedIn.email}
          </span>
          <span className="text-muted-foreground">
            Matched to class list — your submission will be verified.
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className="border-border flex flex-col gap-1 rounded-md border p-3 text-xs">
      <span className="font-medium">
        Signed in as {signedIn.name || signedIn.email}
      </span>
      <span className="text-muted-foreground">
        Your email isn&apos;t on this section&apos;s roster. You can still
        submit, but your attendance will be unverified.
      </span>
    </div>
  );
}

function isSecureContext(): boolean {
  if (typeof window === "undefined") return true;
  // Browsers require HTTPS for geolocation; localhost is exempt.
  return (
    window.isSecureContext ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1"
  );
}

function LiveClock() {
  const [time, setTime] = useState<string>("");
  useEffect(() => {
    setTime(new Date().toLocaleTimeString());
    const id = setInterval(() => setTime(new Date().toLocaleTimeString()), 1000);
    return () => clearInterval(id);
  }, []);
  if (!time) return null;
  return <span className="font-mono tabular-nums">{time}</span>;
}

/**
 * Progressive-refinement GPS capture.
 *
 * watchPosition streams updates as the OS warms up GPS. We keep the most
 * accurate sample, report progress to the caller, and resolve as soon as
 * we have a reading that clears the GOOD threshold. If GPS plateaus above
 * GOOD but below ACCEPTABLE by the soft timeout, we accept it. After the
 * hard timeout we resolve with the best sample we have, or reject if none.
 *
 * This is the standard mitigation for the classic "first reading is the
 * cached IP-based fix" problem on mobile browsers.
 */
function getBestPosition(onProgress: (best: Coords) => void): Promise<Coords> {
  return new Promise((resolve, reject) => {
    let best: Coords | null = null;
    let settled = false;

    const finish = (
      outcome: "resolve" | "reject",
      payload: Coords | Error
    ) => {
      if (settled) return;
      settled = true;
      if (watchId !== undefined) navigator.geolocation.clearWatch(watchId);
      clearTimeout(softTimer);
      clearTimeout(hardTimer);
      if (outcome === "resolve") resolve(payload as Coords);
      else reject(payload as Error);
    };

    const handlePosition = (pos: GeolocationPosition) => {
      const coords: Coords = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracyMeters: Number.isFinite(pos.coords.accuracy)
          ? pos.coords.accuracy
          : null,
      };
      // Keep the most accurate sample seen so far.
      if (
        best === null ||
        (coords.accuracyMeters !== null &&
          (best.accuracyMeters === null ||
            coords.accuracyMeters < best.accuracyMeters))
      ) {
        best = coords;
        onProgress(best);
      }
      if (
        coords.accuracyMeters !== null &&
        coords.accuracyMeters <= GOOD_ACCURACY_METERS
      ) {
        finish("resolve", coords);
      }
    };

    const handleError = (err: GeolocationPositionError) => {
      // If we already have any sample, prefer returning it over erroring.
      if (best !== null) {
        finish("resolve", best);
        return;
      }
      finish(
        "reject",
        new Error(
          err.code === err.PERMISSION_DENIED
            ? "Location permission denied. Please enable GPS and retry."
            : err.code === err.POSITION_UNAVAILABLE
            ? "Could not determine your location. Check GPS signal."
            : err.message || "Failed to get location"
        )
      );
    };

    const softTimer = setTimeout(() => {
      if (
        best &&
        best.accuracyMeters !== null &&
        best.accuracyMeters <= ACCEPTABLE_ACCURACY_METERS
      ) {
        finish("resolve", best);
      }
      // else: keep waiting until the hard timeout for a better fix.
    }, SOFT_TIMEOUT_MS);

    const hardTimer = setTimeout(() => {
      if (best !== null) {
        finish("resolve", best);
      } else {
        finish(
          "reject",
          new Error(
            "Could not get a usable GPS fix. Step outside/near a window and retry."
          )
        );
      }
    }, HARD_TIMEOUT_MS);

    const watchId = navigator.geolocation.watchPosition(
      handlePosition,
      handleError,
      { enableHighAccuracy: true, timeout: HARD_TIMEOUT_MS, maximumAge: 0 }
    );
  });
}
