import { and, asc, eq } from "drizzle-orm";
import { db } from "../db";
import { messages, threads, users } from "../db/schema";

export async function listMessagesForStaff(tenantId: string, threadId: string) {
  const [thread] = await db
    .select()
    .from(threads)
    .where(and(eq(threads.id, threadId), eq(threads.tenantId, tenantId)))
    .limit(1);
  if (!thread) return null;

  const rows = await db
    .select({
      id: messages.id,
      content: messages.content,
      status: messages.status,
      createdAt: messages.createdAt,
      senderId: messages.senderId,
      senderName: users.name,
    })
    .from(messages)
    .innerJoin(users, and(eq(users.id, messages.senderId), eq(users.tenantId, tenantId)))
    .where(and(eq(messages.threadId, thread.id), eq(messages.tenantId, tenantId)))
    .orderBy(asc(messages.createdAt));

  return { thread, rows };
}

export async function listMessagesForClient(
  tenantId: string,
  clientId: string,
  threadId: string,
) {
  const [thread] = await db
    .select()
    .from(threads)
    .where(
      and(
        eq(threads.id, threadId),
        eq(threads.tenantId, tenantId),
        eq(threads.clientId, clientId),
      ),
    )
    .limit(1);
  if (!thread) return null;

  const rows = await db
    .select({
      id: messages.id,
      content: messages.content,
      status: messages.status,
      createdAt: messages.createdAt,
      senderId: messages.senderId,
      senderName: users.name,
    })
    .from(messages)
    .innerJoin(users, and(eq(users.id, messages.senderId), eq(users.tenantId, tenantId)))
    .where(and(eq(messages.threadId, thread.id), eq(messages.tenantId, tenantId)))
    .orderBy(asc(messages.createdAt));

  return { thread, rows };
}
