import { z } from "zod";

export const createSessionSchema = z
  .object({
    sectionId: z.string().optional().default(""),
    title: z
      .string()
      .trim()
      .min(1, "Title is required")
      .max(128, "Title too long"),
    // Accept both datetime-local input strings (no timezone) and ISO strings
    // with zone. We parse in the action.
    startsAt: z.string().min(1, "Start is required"),
    endsAt: z.string().min(1, "End is required"),
  })
  .superRefine((v, ctx) => {
    const s = new Date(v.startsAt);
    const e = new Date(v.endsAt);
    if (Number.isNaN(s.getTime())) {
      ctx.addIssue({
        code: "custom",
        path: ["startsAt"],
        message: "Invalid start time",
      });
    }
    if (Number.isNaN(e.getTime())) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "Invalid end time",
      });
    }
    if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && e <= s) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "End must be after start",
      });
    }
  });

export type CreateSessionInput = z.infer<typeof createSessionSchema>;
