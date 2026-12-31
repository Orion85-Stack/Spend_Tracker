import type { Config } from "@netlify/functions";
import { getUser } from "@netlify/identity";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { auditLog, userData } from "../../db/schema.js";
import { describeSave } from "../../src/audit-diff.js";

// Stores each signed-in user's Spendwell workspace so it follows them to every device.
// Saves use optimistic concurrency: the client sends the version it last loaded, and a
// save is rejected with 409 if another device has saved a newer version in the meantime.
export default async (req: Request) => {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });

  if (req.method === "GET") {
    const [row] = await db
      .select({ data: userData.data, version: userData.version, updatedAt: userData.updatedAt })
      .from(userData)
      .where(eq(userData.userId, user.id));
    return Response.json(row ?? { data: null, version: 0, updatedAt: null }, {
      headers: { "Cache-Control": "no-store" },
    });
  }

  if (req.method === "PUT") {
    let body: { data?: unknown; baseVersion?: unknown; reason?: unknown };
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Invalid JSON." }, { status: 400 });
    }
    const data = body.data;
    if (!data || typeof data !== "object" || !Array.isArray((data as any).transactions)) {
      return Response.json({ error: "Missing workspace data." }, { status: 400 });
    }
    const baseVersion = Number(body.baseVersion) || 0;

    // The audit entries are written in the same transaction as the save, so neither exists without the other.
    const saved = await db.transaction(async (tx) => {
      let before: any = null;
      let rows: { version: number; updatedAt: Date }[];
      if (baseVersion === 0) {
        rows = await tx
          .insert(userData)
          .values({ userId: user.id, data, version: 1 })
          .onConflictDoNothing()
          .returning({ version: userData.version, updatedAt: userData.updatedAt });
      } else {
        const [current] = await tx
          .select({ data: userData.data })
          .from(userData)
          .where(and(eq(userData.userId, user.id), eq(userData.version, baseVersion)))
          .for("update");
        if (!current) return null;
        before = current.data;
        rows = await tx
          .update(userData)
          .set({ data, version: sql`${userData.version} + 1`, updatedAt: sql`now()` })
          .where(and(eq(userData.userId, user.id), eq(userData.version, baseVersion)))
          .returning({ version: userData.version, updatedAt: userData.updatedAt });
      }
      if (!rows.length) return null;

      const entries = describeSave(before, data as any, body.reason === "restore");
      if (entries.length) {
        await tx.insert(auditLog).values(
          entries.map((entry) => ({
            ...entry,
            userId: user.id,
            actorName: user.name ?? "",
            actorEmail: user.email ?? "",
            version: rows[0].version,
          })),
        );
      }
      return { ...rows[0], logged: entries.length };
    });

    if (!saved) {
      return Response.json(
        { error: "Your data was changed on another device." },
        { status: 409 },
      );
    }
    return Response.json(saved);
  }

  return new Response("Method not allowed", { status: 405 });
};

export const config: Config = {
  path: "/api/state",
  method: ["GET", "PUT"],
};
