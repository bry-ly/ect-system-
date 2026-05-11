"use client";
import { authClient } from "@/lib/auth-client";
import { gooeyToast } from "goey-toast";

import { useRouter } from "next/navigation";

export function useSignout() {
  const router = useRouter();

  const handleSignout = async function signOut() {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          router.push("/");
          router.refresh();
          gooeyToast.success("Signed out", {
            description: "Your session has been revoked on this device.",
          });
        },
        onError: (ctx) => {
          gooeyToast.error("Sign-out failed", {
            description:
              ctx?.error?.message ??
              "Please try again or clear your cookies manually.",
          });
        },
      },
    });
  };
  return handleSignout;
}
