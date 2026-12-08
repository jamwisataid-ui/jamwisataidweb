CREATE TYPE "public"."mobile_account_source" AS ENUM('admin', 'self', 'google');--> statement-breakpoint
CREATE TABLE "mobile_pin_reset_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"account_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mobile_accounts" ADD COLUMN "source" "mobile_account_source" DEFAULT 'admin' NOT NULL;--> statement-breakpoint
ALTER TABLE "mobile_accounts" ADD COLUMN "verified_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "mobile_accounts" ADD COLUMN "google_sub" text;--> statement-breakpoint
ALTER TABLE "mobile_pin_reset_codes" ADD CONSTRAINT "mobile_pin_reset_codes_account_id_mobile_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."mobile_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mobile_pin_reset_codes_account_idx" ON "mobile_pin_reset_codes" USING btree ("account_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "mobile_accounts_google_sub_idx" ON "mobile_accounts" USING btree ("google_sub");--> statement-breakpoint
-- Backfill: jamaah accounts that never used an admin activation link were self-registered.
UPDATE "mobile_accounts" AS a SET "source" = 'self'
WHERE a."role" = 'jamaah' AND a."pilgrim_id" IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM "mobile_activation_tokens" t WHERE t."pilgrim_id" = a."pilgrim_id" AND t."used_at" IS NOT NULL
);--> statement-breakpoint
UPDATE "mobile_accounts" SET "verified_at" = COALESCE("activated_at", "created_at") WHERE "source" = 'admin';
