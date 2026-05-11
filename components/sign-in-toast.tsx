"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { gooeyToast } from "goey-toast";

/**
 * Detects the `signedIn=1` query flag set by the sign-in flow after a
 * successful OAuth redirect, fires a welcome toast, and cleans the URL.
 *
 * Mounted once at the root layout so it works for any landing destination
 * (faculty dashboard, student attendance page, custom redirect, …).
 *
 * Runs a single toast per arrival via a ref guard so re-renders don't
 * double-fire.
 */
export function SignInToast() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fired = useRef(false);

  useEffect(() => {
    if (fired.current) return;
    if (searchParams.get("signedIn") !== "1") return;
    fired.current = true;

    gooeyToast.success("Signed in", {
      description: "Welcome back to the ECT System.",
    });

    // Strip the flag so a reload doesn't refire the toast and so the URL
    // stays clean.
    const params = new URLSearchParams(searchParams.toString());
    params.delete("signedIn");
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [searchParams, pathname, router]);

  return null;
}
