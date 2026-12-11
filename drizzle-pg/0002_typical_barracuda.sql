ALTER TABLE "device_players" ADD COLUMN "site" text DEFAULT 'chesscom' NOT NULL;--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN "site" text DEFAULT 'chesscom' NOT NULL;--> statement-breakpoint
ALTER TABLE "synced_months" ADD COLUMN "site" text DEFAULT 'chesscom' NOT NULL;--> statement-breakpoint
ALTER TABLE "device_players" DROP CONSTRAINT "device_players_device_id_player_pk";--> statement-breakpoint
ALTER TABLE "synced_months" DROP CONSTRAINT "synced_months_player_month_pk";--> statement-breakpoint
ALTER TABLE "device_players" ADD CONSTRAINT "device_players_device_id_site_player_pk" PRIMARY KEY("device_id","site","player");--> statement-breakpoint
ALTER TABLE "synced_months" ADD CONSTRAINT "synced_months_site_player_month_pk" PRIMARY KEY("site","player","month");