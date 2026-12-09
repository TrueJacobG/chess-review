CREATE TABLE `game_reviews` (
	`game_uuid` text PRIMARY KEY NOT NULL,
	`engine` text NOT NULL,
	`depth` integer NOT NULL,
	`analyzed_at` text NOT NULL,
	`accuracy_white` real,
	`accuracy_black` real,
	FOREIGN KEY (`game_uuid`) REFERENCES `games`(`uuid`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `move_reviews` (
	`game_uuid` text NOT NULL,
	`ply` integer NOT NULL,
	`color` text NOT NULL,
	`classification` text NOT NULL,
	`win_drop` real NOT NULL,
	`accuracy` real NOT NULL,
	`clock_seconds` real,
	`detail` text NOT NULL,
	PRIMARY KEY(`game_uuid`, `ply`),
	FOREIGN KEY (`game_uuid`) REFERENCES `games`(`uuid`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "move_reviews_color_check" CHECK("move_reviews"."color" in ('w', 'b')),
	CONSTRAINT "move_reviews_classification_check" CHECK("move_reviews"."classification" in ('best', 'good', 'inaccuracy', 'mistake', 'blunder'))
);
--> statement-breakpoint
CREATE INDEX `move_reviews_classification_idx` ON `move_reviews` (`classification`);