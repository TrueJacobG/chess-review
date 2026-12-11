PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_device_players` (
	`device_id` text NOT NULL,
	`site` text DEFAULT 'chesscom' NOT NULL,
	`player` text NOT NULL,
	`seen_at` text NOT NULL,
	PRIMARY KEY(`device_id`, `site`, `player`)
);
--> statement-breakpoint
INSERT INTO `__new_device_players`("device_id", "site", "player", "seen_at") SELECT "device_id", 'chesscom', "player", "seen_at" FROM `device_players`;--> statement-breakpoint
DROP TABLE `device_players`;--> statement-breakpoint
ALTER TABLE `__new_device_players` RENAME TO `device_players`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE TABLE `__new_synced_months` (
	`site` text DEFAULT 'chesscom' NOT NULL,
	`player` text NOT NULL,
	`month` text NOT NULL,
	`fetched_at` text NOT NULL,
	PRIMARY KEY(`site`, `player`, `month`)
);
--> statement-breakpoint
INSERT INTO `__new_synced_months`("site", "player", "month", "fetched_at") SELECT 'chesscom', "player", "month", "fetched_at" FROM `synced_months`;--> statement-breakpoint
DROP TABLE `synced_months`;--> statement-breakpoint
ALTER TABLE `__new_synced_months` RENAME TO `synced_months`;--> statement-breakpoint
ALTER TABLE `games` ADD `site` text DEFAULT 'chesscom' NOT NULL;