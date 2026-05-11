CREATE TYPE "public"."term" AS ENUM('prelim', 'midterm', 'finals');--> statement-breakpoint
CREATE TABLE "academic_period" (
	"id" text PRIMARY KEY NOT NULL,
	"academicYear" text NOT NULL,
	"semester" smallint NOT NULL,
	"term" "term" NOT NULL,
	"startsAt" timestamp with time zone NOT NULL,
	"endsAt" timestamp with time zone NOT NULL,
	"isActive" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_enrollment" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"sectionId" text NOT NULL,
	"academicYear" text NOT NULL,
	"semester" smallint NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "attendance_session" ALTER COLUMN "courseId" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "attendance_session" ALTER COLUMN "sectionId" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "student_enrollment" ADD CONSTRAINT "student_enrollment_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_enrollment" ADD CONSTRAINT "student_enrollment_sectionId_section_id_fk" FOREIGN KEY ("sectionId") REFERENCES "public"."section"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "academic_period_year_sem_term_unique" ON "academic_period" USING btree ("academicYear","semester","term");--> statement-breakpoint
CREATE UNIQUE INDEX "academic_period_only_one_active" ON "academic_period" USING btree ("isActive") WHERE "isActive" = true;--> statement-breakpoint
CREATE UNIQUE INDEX "student_enrollment_user_semester_unique" ON "student_enrollment" USING btree ("userId","academicYear","semester");--> statement-breakpoint
CREATE INDEX "student_enrollment_section_idx" ON "student_enrollment" USING btree ("sectionId");--> statement-breakpoint
CREATE INDEX "student_enrollment_user_idx" ON "student_enrollment" USING btree ("userId");