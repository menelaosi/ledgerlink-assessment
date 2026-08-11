import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { documentRequests } from "../db/schema";
import type { SessionUser } from "../auth";
import { auditLogger } from "./audit-logger";
import { dispatcher } from "./dispatcher";

function formatMessageForUI(payload: Record<string, any>) {
  // Build the trimmed-down UI copy from a clone, not the original object: the
  // caller passes this same `payload` reference to auditLogger.log() right after
  // calling this function, so mutating it here (the previous code did
  // `delete payload.tenant_id` / `delete payload.client_id`) silently stripped
  // those fields from the persisted audit-log record too.
  const metadata = { ...payload };
  delete metadata.tenant_id;
  delete metadata.client_id;
  return {
    heading: payload.status === "approved" ? "Document approved" : "Document rejected",
    detail: `${payload.document_title} was ${payload.status}`,
    metadata,
  };
}

export async function respondToDocument(
  user: SessionUser,
  documentId: string,
  status: "approved" | "rejected",
) {
  const [document] = await db
    .select()
    .from(documentRequests)
    .where(
      and(
        eq(documentRequests.id, documentId),
        eq(documentRequests.tenantId, user.tenantId),
        eq(documentRequests.clientId, user.id),
      ),
    )
    .limit(1);

  if (!document) throw new Error("Document request not found");
  if (document.status !== "pending") throw new Error("Document request has already been answered");

  await db
    .update(documentRequests)
    .set({ status, respondedAt: new Date(), updatedAt: new Date() })
    .where(
      and(
        eq(documentRequests.id, documentId),
        eq(documentRequests.tenantId, user.tenantId),
      ),
    );

  const payload: Record<string, any> = {
    tenant_id: user.tenantId,
    client_id: user.id,
    document_id: document.id,
    document_title: document.title,
    status,
    responded_at: new Date().toISOString(),
  };
  const notification = formatMessageForUI(payload);

  await auditLogger.log({
    tenantId: user.tenantId,
    userId: user.id,
    eventType: `document.${status}`,
    payload,
  });
  await dispatcher.dispatch(user.tenantId, {
    type: "document.updated",
    payload: notification,
  });

  return { ...document, status, respondedAt: new Date() };
}
