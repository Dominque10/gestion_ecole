ALTER TABLE "level_subjects" ADD COLUMN "max_score" integer;--> statement-breakpoint
ALTER TABLE "level_subjects" ADD COLUMN "graded" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "level_subjects" ADD CONSTRAINT "level_subjects_max_score" CHECK ("level_subjects"."max_score" is null or "level_subjects"."max_score" between 1 and 100);--> statement-breakpoint
ALTER TABLE "level_subjects" ADD CONSTRAINT "level_subjects_graded_optional" CHECK ("level_subjects"."graded" or not "level_subjects"."optional");