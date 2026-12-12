ALTER TABLE "matches" ADD COLUMN "ping_radius_meters" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "ping_seed" uuid DEFAULT gen_random_uuid() NOT NULL;