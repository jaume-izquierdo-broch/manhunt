ALTER TABLE "match_players" DROP CONSTRAINT "match_players_status_ck";--> statement-breakpoint
UPDATE "match_players" SET "team" = 'HUNTER', "status" = 'ALIVE' WHERE "status" = 'CAUGHT';--> statement-breakpoint
ALTER TABLE "match_players" ADD CONSTRAINT "match_players_status_ck" CHECK ("match_players"."status" in ('ALIVE','ELIMINATED'));
