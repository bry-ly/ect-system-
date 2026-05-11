import { z } from "zod";

export const attendanceBodySchema = z.object({
  token: z
    .string()
    .trim()
    .min(1, "Token is required")
    .max(64, "Token too long"),
  studentNumber: z
    .string()
    .trim()
    .min(1, "Student number is required")
    .max(32, "Student number too long"),
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required")
    .max(128, "Full name too long"),
  // Section and course are snapshotted from the client for audit — the server
  // still authoritatively fills them from the session, but we preserve what
  // the student saw in the UI.
  section: z.string().trim().min(1).max(64),
  course: z.string().trim().min(1).max(128),
  lat: z
    .number()
    .finite()
    .min(-90, "Invalid latitude")
    .max(90, "Invalid latitude"),
  lng: z
    .number()
    .finite()
    .min(-180, "Invalid longitude")
    .max(180, "Invalid longitude"),
  accuracyMeters: z
    .number()
    .finite()
    .nonnegative()
    .max(100000)
    .nullable()
    .optional(),
});

export type AttendanceBody = z.infer<typeof attendanceBodySchema>;
