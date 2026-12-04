DROP INDEX "matches_join_code_uq";--> statement-breakpoint
CREATE UNIQUE INDEX "matches_join_code_uq" ON "matches" USING btree ("join_code") WHERE "matches"."status" <> 'FINISHED';