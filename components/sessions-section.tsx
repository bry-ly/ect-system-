"use client";

import * as React from "react";
import { CheckIcon, SignOutIcon, TrashIcon } from "@phosphor-icons/react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toastAction } from "@/lib/toast";
import { formatDateTime } from "@/lib/format";

type SessionRow = {
  id: string;
  token: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
};

/**
 * Describe a UA string as "Chrome on macOS" / "Safari on iOS". Best effort —
 * good enough for a user-facing session list. We don't ship a full UA
 * parser just to avoid adding a dependency.
 */
function describeDevice(ua: string | null): string {
  if (!ua) return "Unknown device";
  const os = /Windows/i.test(ua)
    ? "Windows"
    : /iPhone|iPad|iPod/i.test(ua)
      ? "iOS"
      : /Android/i.test(ua)
        ? "Android"
        : /Mac OS X|Macintosh/i.test(ua)
          ? "macOS"
          : /Linux/i.test(ua)
            ? "Linux"
            : "Unknown OS";
  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /OPR\//i.test(ua) || /Opera/i.test(ua)
      ? "Opera"
      : /Firefox\//i.test(ua)
        ? "Firefox"
        : /Chrome\//i.test(ua)
          ? "Chrome"
          : /Safari\//i.test(ua)
            ? "Safari"
            : "Browser";
  return `${browser} · ${os}`;
}

export function SessionsSection() {
  const [loading, setLoading] = React.useState(true);
  const [sessions, setSessions] = React.useState<SessionRow[]>([]);
  const [currentToken, setCurrentToken] = React.useState<string | null>(null);
  const [pendingToken, setPendingToken] = React.useState<string | null>(null);
  const [revokingAll, setRevokingAll] = React.useState(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    try {
      const [list, current] = await Promise.all([
        authClient.listSessions(),
        authClient.getSession(),
      ]);

      const sessionRows = ((list.data ?? []) as unknown as SessionRow[]).map(
        (s) => ({
          ...s,
          createdAt: new Date(s.createdAt),
          updatedAt: new Date(s.updatedAt),
          expiresAt: new Date(s.expiresAt),
        })
      );

      // Sort current session first, then most-recently-used next.
      const active =
        (current.data as unknown as { session: { token: string } } | null)
          ?.session?.token ?? null;
      sessionRows.sort((a, b) => {
        if (a.token === active && b.token !== active) return -1;
        if (b.token === active && a.token !== active) return 1;
        return b.updatedAt.getTime() - a.updatedAt.getTime();
      });

      setSessions(sessionRows);
      setCurrentToken(active);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    // React 19's set-state-in-effect rule would prefer this fetch live in
    // an event handler or a data-fetching library. For a single-shot load
    // tied to component mount (the section only renders while the dialog
    // is open), an effect is the most direct option.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function handleRevoke(token: string) {
    if (pendingToken) return;
    setPendingToken(token);
    const result = await toastAction(
      async () => {
        const res = await authClient.revokeSession({ token });
        if (res.error) {
          return { ok: false as const, error: res.error.message ?? "Failed." };
        }
        return { ok: true as const };
      },
      {
        loading: "Revoking session…",
        success: "Session signed out",
      }
    );
    setPendingToken(null);
    if (result.ok) {
      await load();
    }
  }

  async function handleRevokeOthers() {
    if (revokingAll) return;
    setRevokingAll(true);
    const result = await toastAction(
      async () => {
        const res = await authClient.revokeOtherSessions();
        if (res.error) {
          return { ok: false as const, error: res.error.message ?? "Failed." };
        }
        return { ok: true as const };
      },
      {
        loading: "Signing out other devices…",
        success: "Other sessions revoked",
        description: {
          success: "Only this device is still signed in.",
        },
      }
    );
    setRevokingAll(false);
    if (result.ok) {
      await load();
    }
  }

  const otherCount = sessions.filter((s) => s.token !== currentToken).length;

  return (
    <section
      aria-labelledby="settings-sessions-heading"
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-1">
        <h2 id="settings-sessions-heading" className="text-lg font-semibold">
          Active sessions
        </h2>
        <p className="text-muted-foreground text-xs leading-relaxed">
          Devices and browsers currently signed into your account. Revoke a
          session to sign out that device immediately.
        </p>
      </div>

      {otherCount > 0 && (
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRevokeOthers}
            disabled={revokingAll}
            className="gap-1.5"
          >
            <SignOutIcon />
            Sign out everywhere else
          </Button>
        </div>
      )}

      {loading ? (
        <p className="text-muted-foreground text-xs">Loading sessions…</p>
      ) : sessions.length === 0 ? (
        <p className="text-muted-foreground text-xs">No active sessions.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {sessions.map((s) => {
            const isCurrent = s.token === currentToken;
            const pending = pendingToken === s.token;
            return (
              <li
                key={s.id}
                className="border-border flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-start"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">
                      {describeDevice(s.userAgent)}
                    </span>
                    {isCurrent && (
                      <Badge className="gap-1">
                        <CheckIcon weight="bold" />
                        This device
                      </Badge>
                    )}
                  </div>
                  <span className="text-muted-foreground truncate text-xs">
                    {s.ipAddress ?? "Unknown IP"} · last used{" "}
                    {formatDateTime(s.updatedAt)}
                  </span>
                  <span className="text-muted-foreground text-[10px]">
                    Expires {formatDateTime(s.expiresAt, { dateOnly: true })}
                  </span>
                </div>
                {!isCurrent && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRevoke(s.token)}
                    disabled={pending}
                    aria-label="Revoke this session"
                    className="gap-1 sm:self-center"
                  >
                    <TrashIcon />
                    Revoke
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
