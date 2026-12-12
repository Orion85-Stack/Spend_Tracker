import { pgTable, text, jsonb, integer, timestamp } from "drizzle-orm/pg-core";

// One row per signed-in user holding their full Spendwell workspace
// (transactions, categories, budgets, accounts and settings).
export const userData = pgTable("user_data", {
  userId: text("user_id").primaryKey(),
  data: jsonb("data").notNull(),
  version: integer("version").notNull().default(1),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
