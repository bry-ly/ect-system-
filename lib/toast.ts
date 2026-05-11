"use client";

import { gooeyToast } from "goey-toast";

export type ActionResultLike = { ok: true } | { ok: false; error?: string };

/**
 * Wrap a server action call in a goey-toast promise so the user sees a
 * single morphing toast for the loading → success/error states.
 *
 * The action's `{ ok: false, error }` shape is converted into a rejection so
 * the toast morphs to the red "error" variant. On success, the `success`
 * formatter receives the original result (caller can safely narrow via
 * `r.ok === true`).
 *
 * Usage:
 *   await toastAction(() => createCourse(fd), {
 *     loading: "Creating course…",
 *     success: "Course created",
 *   });
 */
export async function toastAction<R extends ActionResultLike>(
  run: () => Promise<R>,
  opts: {
    loading: string;
    success: string | ((data: R & { ok: true }) => string);
    error?: string | ((err: unknown) => string);
    description?: {
      loading?: string;
      success?: string | ((data: R & { ok: true }) => string);
      error?: string | ((err: unknown) => string);
    };
    action?: {
      success?: { label: string; onClick: () => void; successLabel?: string };
      error?: { label: string; onClick: () => void; successLabel?: string };
    };
  }
): Promise<R> {
  let resolved: R | undefined;
  const promise = run().then((r) => {
    resolved = r;
    if (!r.ok) {
      throw new Error(
        (r as { error?: string }).error ?? "Something went wrong"
      );
    }
    return r;
  });

  gooeyToast.promise(promise, {
    loading: opts.loading,
    success: (data) => {
      if (typeof opts.success === "function") {
        return opts.success(data as R & { ok: true });
      }
      return opts.success;
    },
    error: (err) => {
      if (typeof opts.error === "function") return opts.error(err);
      if (typeof opts.error === "string") return opts.error;
      return err instanceof Error ? err.message : "Something went wrong";
    },
    description: opts.description
      ? {
          loading: opts.description.loading,
          success:
            typeof opts.description.success === "function"
              ? (data) =>
                  (opts.description!.success as (
                    d: R & { ok: true }
                  ) => string)(data as R & { ok: true })
              : opts.description.success,
          error:
            typeof opts.description.error === "function"
              ? (err) =>
                  (opts.description!.error as (e: unknown) => string)(err)
              : opts.description.error,
        }
      : undefined,
    action: opts.action,
  });

  try {
    await promise;
  } catch {
    // swallow; toast already showed the error.
  }
  return resolved ?? ({ ok: false, error: "unknown" } as unknown as R);
}
