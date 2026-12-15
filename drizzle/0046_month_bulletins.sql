ALTER TYPE "public"."report_card_kind" ADD VALUE 'month';--> statement-breakpoint
ALTER TABLE "report_cards" DROP CONSTRAINT "report_cards_kind_period";--> statement-breakpoint
ALTER TABLE "report_cards" ADD COLUMN "month" text;--> statement-breakpoint
CREATE UNIQUE INDEX "report_cards_one_per_month" ON "report_cards" USING btree ("enrollment_id","month") WHERE "report_cards"."month" is not null;--> statement-breakpoint
ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_kind_month" CHECK (("report_cards"."kind"::text = 'month') = ("report_cards"."month" is not null) and ("report_cards"."month" is null or "report_cards"."month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'));--> statement-breakpoint
ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_kind_period" CHECK (("report_cards"."kind"::text = 'annual') = ("report_cards"."period_id" is null));