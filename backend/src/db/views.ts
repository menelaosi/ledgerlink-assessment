import { eq } from "drizzle-orm";
import { db } from ".";
import { threads } from "./schema";

export function tenantVisibleThreads(tenantId: string) {
  return db
    .select({
      id: threads.id,
      tenantId: threads.tenantId,
      title: threads.title,
      clientId: threads.clientId,
      unreadCount: threads.unreadCount,
      createdAt: threads.createdAt,
      updatedAt: threads.updatedAt,
    })
    .from(threads)
    .where(eq(threads.tenantId, tenantId))
    .as("tenant_visible_threads");
}
