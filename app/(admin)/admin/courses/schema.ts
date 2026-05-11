import { z } from "zod";

export const courseInputSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Course code is required")
    .max(32, "Course code too long"),
  name: z
    .string()
    .trim()
    .min(1, "Course name is required")
    .max(128, "Course name too long"),
});

export const sectionInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Section name is required")
    .max(64, "Section name too long"),
});

export type CourseInput = z.infer<typeof courseInputSchema>;
export type SectionInput = z.infer<typeof sectionInputSchema>;
