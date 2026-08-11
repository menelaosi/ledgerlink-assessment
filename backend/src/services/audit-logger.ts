import { desc, eq } from "drizzle-orm";
import { db } from "../db";
import { auditLogs } from "../db/schema";

type AuditInput = {
  tenantId: string;
  userId: string;
  eventType: string;
  payload: Record<string, unknown>;
};

export const auditLogger = {
  async log(input: AuditInput) {
    const entry = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      userId: input.userId,
      eventType: input.eventType,
      payload: input.payload,
      timestamp: new Date(),
    };
    await db.insert(auditLogs).values(entry);
    return entry;
  },

  async list(tenantId: string, limit = 100) {
    return db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.tenantId, tenantId))
      .orderBy(desc(auditLogs.timestamp))
      .limit(Math.min(limit, 200));
  },
};
