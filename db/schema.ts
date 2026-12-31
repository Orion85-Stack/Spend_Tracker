import { pgTable, text, jsonb, integer, timestamp, bigserial, index } from "drizzle-orm/pg-core";

// One row per signed-in user holding their full Spendwell workspace
// (transactions, categories, budgets, accounts and settings).
export const userData = pgTable("user_data", {
  userId: text("user_id").primaryKey(),
  data: jsonb("data").notNull(),
  version: integer("version").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Append-only history of what changed in a workspace, when and by whom. Rows are written by
// /api/state in the same transaction as the save they describe; nothing updates or deletes them.
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    userId: text("user_id").notNull(),
    actorName: text("actor_name").notNull().default(""),
    actorEmail: text("actor_email").notNull().default(""),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    summary: text("summary").notNull(),
    // [{ field, from?, to? }]
    changes: jsonb("changes").notNull().default([]),
    version: integer("version").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_log_user_id_id_idx").on(t.userId, t.id)],
);
