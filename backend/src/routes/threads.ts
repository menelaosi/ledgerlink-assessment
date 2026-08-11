import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../db";
import { tenantVisibleThreads } from "../db/views";
import { messages, threads, users } from "../db/schema";
import type { RequestContext } from "../http";
import { error, json } from "../http";
import { auditLogger } from "../services/audit-logger";
import { listMessagesForClient, listMessagesForStaff } from "../services/message-access";

export async function listThreads({ user }: RequestContext) {
  const visibleThreads = tenantVisibleThreads(user.tenantId);

  let query = db
    .select({
      id: visibleThreads.id,
      title: visibleThreads.title,
      clientId: visibleThreads.clientId,
      clientName: users.name,
      unreadCount: visibleThreads.unreadCount,
      updatedAt: visibleThreads.updatedAt,
    })
    .from(visibleThreads)
    .innerJoin(users, and(eq(users.id, visibleThreads.clientId), eq(users.tenantId, user.tenantId)))
    .$dynamic();
  if (user.role === "client") query = query.where(eq(visibleThreads.clientId, user.id));
  const rows = await query.orderBy(desc(visibleThreads.updatedAt));
  return json(rows);
}

export async function listMessages({ user, params }: RequestContext) {
  const result = user.role === "client"
    ? await listMessagesForClient(user.tenantId, user.id, params.id)
    : await listMessagesForStaff(user.tenantId, params.id);
  if (!result) return error("Thread not found", 404, "NOT_FOUND");
  const { thread, rows } = result;

  const unreadIds = rows.filter((row) => row.senderId !== user.id && row.status === "sent").map((row) => row.id);
  if (unreadIds.length) {
    await db
      .update(messages)
      .set({ status: "read" })
      .where(and(eq(messages.tenantId, user.tenantId), inArray(messages.id, unreadIds)));
    await db
      .update(threads)
      .set({ unreadCount: 0, updatedAt: new Date() })
      .where(and(eq(threads.id, thread.id), eq(threads.tenantId, user.tenantId)));
    await auditLogger.log({
      tenantId: user.tenantId,
      userId: user.id,
      eventType: "message.read",
      payload: { thread_id: thread.id, message_ids: unreadIds },
    });
  }

  return json(rows.map((row) => unreadIds.includes(row.id) ? { ...row, status: "read" } : row));
}
