CREATE TABLE "game_reviews" (
	"game_uuid" text PRIMARY KEY NOT NULL,
	"engine" text NOT NULL,
	"depth" integer NOT NULL,
	"analyzed_at" text NOT NULL,
	"accuracy_white" double precision,
	"accuracy_black" double precision
);
--> statement-breakpoint
CREATE TABLE "games" (
	"uuid" text PRIMARY KEY NOT NULL,
	"url" text NOT NULL,
	"played_at" text NOT NULL,
	"time_control" text NOT NULL,
	"time_class" text NOT NULL,
	"rated" boolean NOT NULL,
	"white_username" text NOT NULL,
	"white_rating" integer NOT NULL,
	"white_result" text NOT NULL,
	"black_username" text NOT NULL,
	"black_rating" integer NOT NULL,
	"black_result" text NOT NULL,
	"accuracy_white" double precision,
	"accuracy_black" double precision,
	"pgn" text NOT NULL,
	"final_fen" text
);
--> statement-breakpoint
CREATE TABLE "move_reviews" (
	"game_uuid" text NOT NULL,
	"ply" integer NOT NULL,
	"color" text NOT NULL,
	"classification" text NOT NULL,
	"win_drop" double precision NOT NULL,
	"accuracy" double precision NOT NULL,
	"clock_seconds" double precision,
	"detail" jsonb NOT NULL,
	CONSTRAINT "move_reviews_game_uuid_ply_pk" PRIMARY KEY("game_uuid","ply"),
	CONSTRAINT "move_reviews_color_check" CHECK ("move_reviews"."color" in ('w', 'b')),
	CONSTRAINT "move_reviews_classification_check" CHECK ("move_reviews"."classification" in ('best', 'good', 'inaccuracy', 'mistake', 'blunder'))
);
--> statement-breakpoint
CREATE TABLE "synced_months" (
	"player" text NOT NULL,
	"month" text NOT NULL,
	"fetched_at" text NOT NULL,
	CONSTRAINT "synced_months_player_month_pk" PRIMARY KEY("player","month")
);
--> statement-breakpoint
ALTER TABLE "game_reviews" ADD CONSTRAINT "game_reviews_game_uuid_games_uuid_fk" FOREIGN KEY ("game_uuid") REFERENCES "public"."games"("uuid") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "move_reviews" ADD CONSTRAINT "move_reviews_game_uuid_games_uuid_fk" FOREIGN KEY ("game_uuid") REFERENCES "public"."games"("uuid") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "games_played_at_idx" ON "games" USING btree ("played_at");--> statement-breakpoint
CREATE INDEX "games_white_lower_idx" ON "games" USING btree (lower("white_username"));--> statement-breakpoint
CREATE INDEX "games_black_lower_idx" ON "games" USING btree (lower("black_username"));--> statement-breakpoint
CREATE INDEX "move_reviews_classification_idx" ON "move_reviews" USING btree ("classification");