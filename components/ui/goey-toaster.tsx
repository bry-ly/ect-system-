"use client";

import { GooeyToaster as GooeyToasterPrimitive, gooeyToast } from "goey-toast";
import type { GooeyToasterProps } from "goey-toast";
import { useTheme } from "next-themes";
import "goey-toast/styles.css";

export { gooeyToast };
export type { GooeyToasterProps };
export type {
  GooeyToastOptions,
  GooeyPromiseData,
  GooeyToastAction,
  GooeyToastClassNames,
  GooeyToastTimings,
} from "goey-toast";

/**
 * App-wide Goey toast host.
 *
 * - Reads light/dark from next-themes so toasts match the app theme.
 * - Top-right position so it doesn't cover the "Submit attendance" CTA on
 *   mobile (the student form is the most sensitive touch target).
 * - Close button visible on hover, progress bar to signal pending dismiss.
 * - "smooth" preset keeps the morph animation readable even for users with
 *   motion sensitivity (still goey, just gentler than the default).
 */
function GooeyToaster(props: GooeyToasterProps) {
  const { resolvedTheme } = useTheme();
  const theme: "light" | "dark" = resolvedTheme === "dark" ? "dark" : "light";
  return (
    <GooeyToasterPrimitive
      position="top-right"
      theme={theme}
      closeButton
      showProgress
      richColors
      preset="smooth"
      visibleToasts={4}
      gap={10}
      offset="16px"
      {...props}
    />
  );
}

export { GooeyToaster };
