import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { messages, threads } from "../db/schema";
import type { RequestContext } from "../http";
import { error, json, readJson } from "../http";
import { dispatcher } from "../services/dispatcher";

const messageInput = z.object({
  content: z.string().trim().min(1).max(4000),
});

export async function createMessage(context: RequestContext) {
  const { user, params, request } = context;
  const body = messageInput.safeParse(await readJson<unknown>(request));
  if (!body.success) return error(body.error.issues[0]?.message ?? "Invalid message");

  const [thread] = await db
    .select()
    .from(threads)
    .where(and(eq(threads.id, params.id), eq(threads.tenantId, user.tenantId)))
    .limit(1);
  if (!thread || (user.role === "client" && thread.clientId !== user.id)) {
    return error("Thread not found", 404, "NOT_FOUND");
  }

  const message = {
    id: crypto.randomUUID(),
    tenantId: user.tenantId,
    threadId: thread.id,
    senderId: user.id,
    content: body.data.content,
    status: "sent" as const,
    createdAt: new Date(),
  };

  await db.transaction(async (tx) => {
    await tx.insert(messages).values(message);
    await Bun.sleep(6);
    await tx
      .update(threads)
      .set({
        unreadCount: sql`${threads.unreadCount} + 1`,
        updatedAt: new Date(),
      })
      .where(and(eq(threads.id, thread.id), eq(threads.tenantId, user.tenantId)));
  });

  await dispatcher.dispatch(user.tenantId, {
    type: "message.created",
    payload: { ...message, senderName: user.name },
  });
  return json({ ...message, senderName: user.name }, 201);
}
