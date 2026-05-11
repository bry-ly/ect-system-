CREATE TYPE "public"."user_role" AS ENUM('student', 'faculty', 'admin');--> statement-breakpoint
CREATE TYPE "public"."attendance_status" AS ENUM('scheduled', 'open', 'closed');--> statement-breakpoint
CREATE TABLE "account" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"providerId" text NOT NULL,
	"accountId" text NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp with time zone,
	"refreshTokenExpiresAt" timestamp with time zone,
	"scope" text,
	"password" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"token" text NOT NULL,
	"ipAddress" text,
	"userAgent" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "user" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"emailVerified" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	"image" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	"role" "user_role" DEFAULT 'student' NOT NULL,
	"studentNumber" text,
	CONSTRAINT "user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp with time zone NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "course" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"ownerFacultyId" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "section" (
	"id" text PRIMARY KEY NOT NULL,
	"courseId" text NOT NULL,
	"name" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roster_entry" (
	"id" text PRIMARY KEY NOT NULL,
	"sectionId" text NOT NULL,
	"studentNumber" text NOT NULL,
	"fullName" text NOT NULL,
	"email" text NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_session" (
	"id" text PRIMARY KEY NOT NULL,
	"facultyId" text NOT NULL,
	"courseId" text NOT NULL,
	"sectionId" text NOT NULL,
	"title" text NOT NULL,
	"token" text NOT NULL,
	"startsAt" timestamp with time zone NOT NULL,
	"endsAt" timestamp with time zone NOT NULL,
	"status" "attendance_status" DEFAULT 'scheduled' NOT NULL,
	"manualOpenedAt" timestamp with time zone,
	"manualClosedAt" timestamp with time zone,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attendance_session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "attendance_submission" (
	"id" text PRIMARY KEY NOT NULL,
	"sessionId" text NOT NULL,
	"rosterEntryId" text,
	"userId" text,
	"studentNumber" text NOT NULL,
	"fullName" text NOT NULL,
	"section" text NOT NULL,
	"course" text NOT NULL,
	"lat" real NOT NULL,
	"lng" real NOT NULL,
	"accuracyMeters" real,
	"address" text,
	"verified" boolean DEFAULT false NOT NULL,
	"submittedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account" ADD CONSTRAINT "account_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session" ADD CONSTRAINT "session_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course" ADD CONSTRAINT "course_ownerFacultyId_user_id_fk" FOREIGN KEY ("ownerFacultyId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section" ADD CONSTRAINT "section_courseId_course_id_fk" FOREIGN KEY ("courseId") REFERENCES "public"."course"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "roster_entry" ADD CONSTRAINT "roster_entry_sectionId_section_id_fk" FOREIGN KEY ("sectionId") REFERENCES "public"."section"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_session" ADD CONSTRAINT "attendance_session_facultyId_user_id_fk" FOREIGN KEY ("facultyId") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_session" ADD CONSTRAINT "attendance_session_courseId_course_id_fk" FOREIGN KEY ("courseId") REFERENCES "public"."course"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_session" ADD CONSTRAINT "attendance_session_sectionId_section_id_fk" FOREIGN KEY ("sectionId") REFERENCES "public"."section"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_submission" ADD CONSTRAINT "attendance_submission_sessionId_attendance_session_id_fk" FOREIGN KEY ("sessionId") REFERENCES "public"."attendance_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_submission" ADD CONSTRAINT "attendance_submission_rosterEntryId_roster_entry_id_fk" FOREIGN KEY ("rosterEntryId") REFERENCES "public"."roster_entry"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "attendance_submission" ADD CONSTRAINT "attendance_submission_userId_user_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "course_owner_code_unique" ON "course" USING btree ("ownerFacultyId","code");--> statement-breakpoint
CREATE UNIQUE INDEX "section_course_name_unique" ON "section" USING btree ("courseId","name");--> statement-breakpoint
CREATE UNIQUE INDEX "roster_section_email_unique" ON "roster_entry" USING btree ("sectionId","email");--> statement-breakpoint
CREATE UNIQUE INDEX "roster_section_student_number_unique" ON "roster_entry" USING btree ("sectionId","studentNumber");--> statement-breakpoint
CREATE INDEX "attendance_session_faculty_idx" ON "attendance_session" USING btree ("facultyId");--> statement-breakpoint
CREATE INDEX "attendance_session_section_idx" ON "attendance_session" USING btree ("sectionId");--> statement-breakpoint
CREATE UNIQUE INDEX "attendance_submission_session_student_unique" ON "attendance_submission" USING btree ("sessionId","studentNumber");--> statement-breakpoint
CREATE INDEX "attendance_submission_session_idx" ON "attendance_submission" USING btree ("sessionId");