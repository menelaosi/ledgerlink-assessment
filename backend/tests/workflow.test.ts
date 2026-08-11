import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import type { SessionUser } from "../src/auth";
import { db } from "../src/db";
import { auditLogs, documentRequests, tenants, users } from "../src/db/schema";
import { respondToDocument } from "../src/services/workflow";

// Regression coverage for the audit-log integrity bug found during assessment:
// formatMessageForUI() used to `delete payload.tenant_id` / `delete
// payload.client_id` on the same object reference that gets persisted to the
// audit log immediately after, so the compliance record for every document
// approve/reject silently lost those two fields.

describe("audit log integrity for document responses", () => {
  const tenantId = `test-tenant-${crypto.randomUUID()}`;
  const clientId = `test-client-${crypto.randomUUID()}`;
  const documentId = `test-document-${crypto.randomUUID()}`;

  beforeAll(async () => {
    await db.insert(tenants).values({ id: tenantId, name: "Test Tenant" });
    await db.insert(users).values({
      id: clientId,
      tenantId,
      role: "client",
      name: "Test Client",
      email: `${clientId}@test.local`,
    });
    await db.insert(documentRequests).values({
      id: documentId,
      tenantId,
      clientId,
      title: "Test Document",
      status: "pending",
    });
  });

  afterAll(async () => {
    await db.delete(tenants).where(eq(tenants.id, tenantId));
  });

  test("approving a document keeps tenant_id and client_id in the persisted audit payload", async () => {
    const user = { id: clientId, tenantId, role: "client", name: "Test Client" } as unknown as SessionUser;
    await respondToDocument(user, documentId, "approved");

    const [log] = await db.select().from(auditLogs).where(eq(auditLogs.tenantId, tenantId));
    expect(log).toBeDefined();
    expect(log.payload).toMatchObject({
      tenant_id: tenantId,
      client_id: clientId,
      document_id: documentId,
      status: "approved",
    });
  });
});
