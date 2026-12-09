CREATE TABLE `games` (
	`uuid` text PRIMARY KEY NOT NULL,
	`url` text NOT NULL,
	`played_at` text NOT NULL,
	`time_control` text NOT NULL,
	`time_class` text NOT NULL,
	`rated` integer NOT NULL,
	`white_username` text NOT NULL,
	`white_rating` integer NOT NULL,
	`white_result` text NOT NULL,
	`black_username` text NOT NULL,
	`black_rating` integer NOT NULL,
	`black_result` text NOT NULL,
	`accuracy_white` real,
	`accuracy_black` real,
	`pgn` text NOT NULL,
	`final_fen` text
);
--> statement-breakpoint
CREATE INDEX `games_played_at_idx` ON `games` (`played_at`);--> statement-breakpoint
CREATE TABLE `synced_months` (
	`player` text NOT NULL,
	`month` text NOT NULL,
	`fetched_at` text NOT NULL,
	PRIMARY KEY(`player`, `month`)
);
