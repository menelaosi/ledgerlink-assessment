import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq } from "drizzle-orm";
import { app } from "../src/app";
import { auth } from "../src/auth";
import { config } from "../src/config";
import { db } from "../src/db";
import { tenants } from "../src/db/schema";

// Regression coverage for the multi-tenant privilege-escalation vulnerability
// found during assessment: better-auth's `additionalFields` (tenantId, role)
// default to being self-service editable via POST /api/auth/update-user, which
// let ANY authenticated user reassign themselves to another firm's tenant and/or
// grant themselves the staff role. Verified live before the fix (auth.ts
// databaseHooks.user.update.before) with:
//   sign in as a seeded client -> POST /api/auth/update-user
//   {"role":"staff","tenantId":"firm-harbor"} -> /api/me confirmed the
//   escalation -> /api/threads returned the other firm's client threads.

const ORIGIN = config.frontendUrl;
const PASSWORD = "Welcome123!";

const tenantA = `test-tenant-a-${crypto.randomUUID()}`;
const tenantB = `test-tenant-b-${crypto.randomUUID()}`;
const clientAEmail = `client-a-${tenantA}@test.local`;

function firstCookie(response: Response): string {
  const cookies = response.headers.getSetCookie();
  if (!cookies.length) throw new Error("Expected a Set-Cookie header");
  return cookies.map((entry) => entry.split(";")[0]).join("; ");
}

async function signIn(email: string) {
  const response = await app(
    new Request("http://localhost:3001/api/auth/sign-in/email", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN },
      body: JSON.stringify({ email, password: PASSWORD }),
    }),
  );
  expect(response.status).toBe(200);
  return firstCookie(response);
}

async function me(cookie: string) {
  const response = await app(
    new Request("http://localhost:3001/api/me", { headers: { cookie, origin: ORIGIN } }),
  );
  expect(response.status).toBe(200);
  return (await response.json()) as { user: { tenantId: string; role: string; name: string } };
}

describe("privilege escalation via /api/auth/update-user", () => {
  beforeAll(async () => {
    await db.insert(tenants).values([
      { id: tenantA, name: "Test Tenant A" },
      { id: tenantB, name: "Test Tenant B" },
    ]);
    await auth.api.signUpEmail({
      body: { name: "Test Client A", email: clientAEmail, password: PASSWORD, tenantId: tenantA, role: "client" },
    });
  });

  afterAll(async () => {
    // ON DELETE CASCADE removes the users/sessions/accounts created for these tenants.
    await db.delete(tenants).where(eq(tenants.id, tenantA));
    await db.delete(tenants).where(eq(tenants.id, tenantB));
  });

  test("a client cannot reassign their own tenantId or role", async () => {
    const cookie = await signIn(clientAEmail);
    const before = await me(cookie);
    expect(before.user).toMatchObject({ tenantId: tenantA, role: "client" });

    const escalate = await app(
      new Request("http://localhost:3001/api/auth/update-user", {
        method: "POST",
        headers: { "content-type": "application/json", cookie, origin: ORIGIN },
        body: JSON.stringify({ role: "staff", tenantId: tenantB }),
      }),
    );
    expect(escalate.ok).toBe(false);

    const after = await me(cookie);
    expect(after.user).toMatchObject({ tenantId: tenantA, role: "client" });
  });

  test("a blocked escalation attempt leaves cross-tenant data inaccessible", async () => {
    const cookie = await signIn(clientAEmail);
    await app(
      new Request("http://localhost:3001/api/auth/update-user", {
        method: "POST",
        headers: { "content-type": "application/json", cookie, origin: ORIGIN },
        body: JSON.stringify({ role: "staff", tenantId: tenantB }),
      }),
    );

    const threads = await app(
      new Request("http://localhost:3001/api/threads", { headers: { cookie, origin: ORIGIN } }),
    );
    expect(threads.status).toBe(200);
    expect(await threads.json()).toEqual([]);

    const auditLogs = await app(
      new Request("http://localhost:3001/api/audit-logs", { headers: { cookie, origin: ORIGIN } }),
    );
    // Still role "client": staff-only endpoint must stay forbidden.
    expect(auditLogs.status).toBe(403);
  });

  test("ordinary profile fields remain editable", async () => {
    const cookie = await signIn(clientAEmail);
    const response = await app(
      new Request("http://localhost:3001/api/auth/update-user", {
        method: "POST",
        headers: { "content-type": "application/json", cookie, origin: ORIGIN },
        body: JSON.stringify({ name: "Updated Name" }),
      }),
    );
    expect(response.status).toBe(200);

    const after = await me(cookie);
    expect(after.user).toMatchObject({ name: "Updated Name", tenantId: tenantA, role: "client" });
  });
});
