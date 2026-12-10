CREATE TABLE "device_players" (
	"device_id" text NOT NULL,
	"player" text NOT NULL,
	"seen_at" text NOT NULL,
	CONSTRAINT "device_players_device_id_player_pk" PRIMARY KEY("device_id","player")
);
--> statement-breakpoint
ALTER TABLE "game_reviews" DROP CONSTRAINT "game_reviews_pkey";--> statement-breakpoint
ALTER TABLE "move_reviews" DROP CONSTRAINT "move_reviews_game_uuid_ply_pk";--> statement-breakpoint
ALTER TABLE "game_reviews" ADD COLUMN "device_id" text NOT NULL DEFAULT 'local';--> statement-breakpoint
ALTER TABLE "game_reviews" ALTER COLUMN "device_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "move_reviews" ADD COLUMN "device_id" text NOT NULL DEFAULT 'local';--> statement-breakpoint
ALTER TABLE "move_reviews" ALTER COLUMN "device_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "game_reviews" ADD CONSTRAINT "game_reviews_device_id_game_uuid_pk" PRIMARY KEY("device_id","game_uuid");--> statement-breakpoint
ALTER TABLE "move_reviews" ADD CONSTRAINT "move_reviews_device_id_game_uuid_ply_pk" PRIMARY KEY("device_id","game_uuid","ply");
--> statement-breakpoint
INSERT INTO "device_players"("device_id", "player", "seen_at") SELECT 'local', "player", max("fetched_at") FROM "synced_months" GROUP BY "player";
