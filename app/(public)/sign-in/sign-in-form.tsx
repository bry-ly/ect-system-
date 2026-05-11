"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { authClient } from "@/lib/auth-client";
import { gooeyToast } from "goey-toast";
import { GoogleLogoIcon } from "@phosphor-icons/react";

const subscribeNoop = () => () => {};

export default function SignInForm({ redirectTo }: { redirectTo: string }) {
  const [loading, setLoading] = useState(false);

  // next/react hydration: the "last used method" is read from a cookie
  // that's only accessible on the client. Defer to post-mount so the
  // server and first client render match.
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );
  const isLastGoogle =
    mounted && authClient.isLastUsedLoginMethod("google");

  async function handleSignIn() {
    setLoading(true);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: withSignedInFlag(redirectTo),
      });
      // The call above redirects the browser to Google; if we reach here the
      // redirect didn't happen, so show an error.
      setLoading(false);
    } catch (err) {
      setLoading(false);
      const msg = err instanceof Error ? err.message : "Sign-in failed";
      gooeyToast.error("Couldn't start sign-in", {
        description: msg,
        action: {
          label: "Retry",
          onClick: handleSignIn,
        },
      });
    }
  }

  return (
    <div className="relative w-fit">
      <Button
        onClick={handleSignIn}
        disabled={loading}
        size="lg"
        variant="outline"
        className="gap-2 px-4"
      >
        <GoogleLogoIcon weight="bold" />
        {loading ? "Redirecting…" : "Continue with Google"}
      </Button>
      {isLastGoogle && (
        <Badge
          aria-label="Last used sign-in method"
          className="ring-background pointer-events-none absolute -top-2 -right-2 ring-2"
        >
          Last used
        </Badge>
      )}
    </div>
  );
}

/**
 * Appends `?signedIn=1` to the redirect URL while preserving any existing
 * query string. The landing page's <SignInToast /> reads this flag to fire
 * a success toast and then strips it from the URL.
 */
function withSignedInFlag(redirectTo: string): string {
  // redirectTo is validated in the sign-in page as starting with "/", so it
  // is always safe to parse against the current origin.
  const url = new URL(redirectTo, window.location.origin);
  url.searchParams.set("signedIn", "1");
  return url.pathname + url.search + url.hash;
}
