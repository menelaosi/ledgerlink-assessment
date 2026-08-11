import { and, count, eq } from "drizzle-orm";
import { db, sqlite } from "../db";
import { documentRequests, threads, users } from "../db/schema";
import type { RequestContext } from "../http";
import { json } from "../http";

export async function dashboardRoute({ user }: RequestContext) {
  const tenant = eq(threads.tenantId, user.tenantId);
  const visibleThreads = user.role === "client"
    ? and(tenant, eq(threads.clientId, user.id))
    : tenant;
  const documentTenant = eq(documentRequests.tenantId, user.tenantId);
  const visibleDocuments = user.role === "client"
    ? and(documentTenant, eq(documentRequests.clientId, user.id))
    : documentTenant;

  const [[threadTotal], messageTotal, [pendingTotal], [clientTotal]] = await Promise.all([
    db.select({ value: count() }).from(threads).where(visibleThreads),
    sqlite
      .query<{ value: number }, [string]>(
        "SELECT count(*) AS value FROM messages WHERE tenant_id = ?",
      )
      .get(user.tenantId),
    db.select({ value: count() }).from(documentRequests).where(
      and(visibleDocuments, eq(documentRequests.status, "pending")),
    ),
    db.select({ value: count() }).from(users).where(
      and(eq(users.tenantId, user.tenantId), eq(users.role, "client")),
    ),
  ]);

  return json({
    threads: threadTotal.value,
    messages: messageTotal?.value ?? 0,
    pendingDocuments: pendingTotal.value,
    clients: clientTotal.value,
  });
}
