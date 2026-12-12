ALTER TABLE "users" ADD COLUMN "email_verified_at" timestamp with time zone;--> statement-breakpoint
-- Accounts from before email verification keep working: they count as verified.
UPDATE "users" SET "email_verified_at" = "created_at";
