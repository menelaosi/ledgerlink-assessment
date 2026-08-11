import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { messages } from "../db/schema";
import type { RequestContext } from "../http";
import { error, json } from "../http";

export async function previewMessage({ user, params }: RequestContext) {
  const [message] = await db
    .select({
      id: messages.id,
      content: messages.content,
      status: messages.status,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(and(eq(messages.id, params.id), eq(messages.tenantId, user.tenantId)))
    .limit(1);

  return message ? json(message) : error("Message not found", 404, "NOT_FOUND");
}
