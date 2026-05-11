"use client";

import { SignOutIcon } from "@phosphor-icons/react";
import { useSignout } from "@/hooks/use-signout";

/**
 * Inline sign-out button. Uses the shared useSignout hook so the toast
 * and redirect behavior matches everywhere else in the app.
 */
export function SignOutButton({
  variant = "ghost",
}: {
  /** Visual style. "ghost" = subtle link-ish; "outline" = bordered button. */
  variant?: "ghost" | "outline";
}) {
  const signOut = useSignout();

  const base =
    "inline-flex h-10 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors";
  const styles =
    variant === "outline"
      ? "border-border hover:bg-accent hover:text-accent-foreground border"
      : "text-muted-foreground hover:text-foreground";

  return (
    <button type="button" onClick={() => signOut()} className={`${base} ${styles}`}>
      <SignOutIcon className="size-4" />
      Sign out
    </button>
  );
}
