CREATE TABLE `device_players` (
	`device_id` text NOT NULL,
	`player` text NOT NULL,
	`seen_at` text NOT NULL,
	PRIMARY KEY(`device_id`, `player`)
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_move_reviews` (
	`device_id` text DEFAULT 'local' NOT NULL,
	`game_uuid` text NOT NULL,
	`ply` integer NOT NULL,
	`color` text NOT NULL,
	`classification` text NOT NULL,
	`win_drop` real NOT NULL,
	`accuracy` real NOT NULL,
	`clock_seconds` real,
	`detail` text NOT NULL,
	PRIMARY KEY(`device_id`, `game_uuid`, `ply`),
	FOREIGN KEY (`game_uuid`) REFERENCES `games`(`uuid`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "move_reviews_color_check" CHECK("__new_move_reviews"."color" in ('w', 'b')),
	CONSTRAINT "move_reviews_classification_check" CHECK("__new_move_reviews"."classification" in ('best', 'good', 'inaccuracy', 'mistake', 'blunder'))
);
--> statement-breakpoint
INSERT INTO `__new_move_reviews`("game_uuid", "ply", "color", "classification", "win_drop", "accuracy", "clock_seconds", "detail") SELECT "game_uuid", "ply", "color", "classification", "win_drop", "accuracy", "clock_seconds", "detail" FROM `move_reviews`;--> statement-breakpoint
DROP TABLE `move_reviews`;--> statement-breakpoint
ALTER TABLE `__new_move_reviews` RENAME TO `move_reviews`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `move_reviews_classification_idx` ON `move_reviews` (`classification`);--> statement-breakpoint
CREATE TABLE `__new_game_reviews` (
	`device_id` text DEFAULT 'local' NOT NULL,
	`game_uuid` text NOT NULL,
	`engine` text NOT NULL,
	`depth` integer NOT NULL,
	`analyzed_at` text NOT NULL,
	`accuracy_white` real,
	`accuracy_black` real,
	PRIMARY KEY(`device_id`, `game_uuid`),
	FOREIGN KEY (`game_uuid`) REFERENCES `games`(`uuid`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_game_reviews`("game_uuid", "engine", "depth", "analyzed_at", "accuracy_white", "accuracy_black") SELECT "game_uuid", "engine", "depth", "analyzed_at", "accuracy_white", "accuracy_black" FROM `game_reviews`;--> statement-breakpoint
DROP TABLE `game_reviews`;--> statement-breakpoint
ALTER TABLE `__new_game_reviews` RENAME TO `game_reviews`;--> statement-breakpoint
INSERT INTO `device_players`("device_id", "player", "seen_at") SELECT 'local', "player", max("fetched_at") FROM `synced_months` GROUP BY "player";
