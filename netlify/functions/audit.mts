import type { Config } from "@netlify/functions";
import { getUser } from "@netlify/identity";
import { and, desc, eq, ilike, lt, or, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { auditLog } from "../../db/schema.js";

const MAX_LIMIT = 500;

// Reads the signed-in user's audit log, newest first. There is deliberately no way to change it here.
export default async (req: Request) => {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });

  const params = new URL(req.url).searchParams;
  const limit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(Number(params.get("limit"))) || 50));
  const before = Number(params.get("before"));
  const entity = params.get("entity");
  const action = params.get("action");
  const search = (params.get("q") ?? "").trim().slice(0, 200);
  const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;

  const rows = await db
    .select({
      id: auditLog.id,
      actorName: auditLog.actorName,
      actorEmail: auditLog.actorEmail,
      action: auditLog.action,
      entity: auditLog.entity,
      summary: auditLog.summary,
      changes: auditLog.changes,
      createdAt: auditLog.createdAt,
    })
    .from(auditLog)
    .where(
      and(
        eq(auditLog.userId, user.id),
        Number.isSafeInteger(before) && before > 0 ? lt(auditLog.id, before) : undefined,
        entity ? eq(auditLog.entity, entity) : undefined,
        action ? eq(auditLog.action, action) : undefined,
        search ? or(ilike(auditLog.summary, pattern), sql`${auditLog.changes}::text ilike ${pattern}`) : undefined,
      ),
    )
    .orderBy(desc(auditLog.id))
    .limit(limit + 1);

  return Response.json(
    { entries: rows.slice(0, limit), more: rows.length > limit },
    { headers: { "Cache-Control": "no-store" } },
  );
};

export const config: Config = {
  path: "/api/audit",
  method: "GET",
};
