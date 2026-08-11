import { and, desc, eq } from "drizzle-orm";
import { db } from "../db";
import { documentRequests, users } from "../db/schema";
import type { RequestContext } from "../http";
import { error, json } from "../http";
import { respondToDocument } from "../services/workflow";

export async function listDocuments({ user }: RequestContext) {
  const tenantFilter = eq(documentRequests.tenantId, user.tenantId);
  const visibleFilter = user.role === "client"
    ? and(tenantFilter, eq(documentRequests.clientId, user.id))
    : tenantFilter;
  const rows = await db
    .select({
      id: documentRequests.id,
      title: documentRequests.title,
      description: documentRequests.description,
      status: documentRequests.status,
      dueAt: documentRequests.dueAt,
      respondedAt: documentRequests.respondedAt,
      createdAt: documentRequests.createdAt,
      clientId: documentRequests.clientId,
      clientName: users.name,
    })
    .from(documentRequests)
    .innerJoin(users, and(eq(users.id, documentRequests.clientId), eq(users.tenantId, user.tenantId)))
    .where(visibleFilter)
    .orderBy(desc(documentRequests.createdAt));
  return json(rows);
}

export async function updateDocument({ user, params }: RequestContext) {
  if (user.role !== "client") return error("Only clients can answer requests", 403, "FORBIDDEN");
  const status = params.action === "approve" ? "approved" : "rejected";
  try {
    return json(await respondToDocument(user, params.id, status));
  } catch (cause) {
    return error(cause instanceof Error ? cause.message : "Unable to update document", 409, "CONFLICT");
  }
}
