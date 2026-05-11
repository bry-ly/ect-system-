import { z } from "zod";

/**
 * Shared input schema for onboarding and enrollment-change flows.
 *
 * `fullName` is captured during onboarding so the student's display name
 * reflects their registered name (rather than whatever Google returned).
 * It is written back to `user.name` on submit.
 */
export const enrollmentInputSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(120, "Full name is too long"),
  studentNumber: z
    .string()
    .trim()
    .min(3, "Student number is too short")
    .max(40, "Student number is too long"),
  sectionId: z.string().min(1, "Pick a section"),
});

export type EnrollmentInput = z.infer<typeof enrollmentInputSchema>;
