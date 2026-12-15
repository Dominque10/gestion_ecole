-- Bulletin mensuel (école pilote n° 1, H168) : pas de conseil de classe, publié directement par la
-- direction. Les autres fiches restent publiables seulement après la validation du conseil.
ALTER TABLE "report_cards" DROP CONSTRAINT "report_cards_published_after_council";--> statement-breakpoint
ALTER TABLE "report_cards" ADD CONSTRAINT "report_cards_published_after_council" CHECK ("published_at" is null or (("council_validated_at" is not null or "month" is not null) and "snapshot" is not null and "published_by" is not null));
