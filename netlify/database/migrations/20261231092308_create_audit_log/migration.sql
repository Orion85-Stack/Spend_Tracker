CREATE TABLE "audit_log" (
	"id" bigserial PRIMARY KEY,
	"user_id" text NOT NULL,
	"actor_name" text DEFAULT '' NOT NULL,
	"actor_email" text DEFAULT '' NOT NULL,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"summary" text NOT NULL,
	"changes" jsonb DEFAULT '[]' NOT NULL,
	"version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "audit_log_user_id_id_idx" ON "audit_log" ("user_id","id");