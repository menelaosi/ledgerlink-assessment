import { describe, expect, test } from "bun:test";
import { dispatcher } from "../src/services/dispatcher";

// Regression coverage for the cross-tenant SSE leak found during assessment:
// dispatch() used to route the tenant id through a module-level shared mutable
// variable (currentTenantContext) instead of the per-call `tenantId` parameter.
// Two dispatch() calls started close together for *different* tenants would
// race on that variable across the internal `await Bun.sleep(10)`, so a
// message from tenant A could be delivered to tenant B's live event stream (and
// vice versa). Verified live before the fix: two firms with an open
// /api/events connection each, one message posted per firm at nearly the same
// moment -> both events arrived on the second firm's stream only, the first
// firm's stream got nothing.

describe("EventDispatcher cross-tenant isolation", () => {
  test("concurrent dispatches for different tenants never cross channels", async () => {
    const tenantA = `tenant-a-${crypto.randomUUID()}`;
    const tenantB = `tenant-b-${crypto.randomUUID()}`;

    const receivedByA: unknown[] = [];
    const receivedByB: unknown[] = [];
    const unsubscribeA = dispatcher.subscribe(tenantA, (event) => receivedByA.push(event));
    const unsubscribeB = dispatcher.subscribe(tenantB, (event) => receivedByB.push(event));

    try {
      // Fire both dispatches without awaiting individually, mirroring two
      // firms' users sending messages at nearly the same moment in production.
      await Promise.all([
        dispatcher.dispatch(tenantA, { type: "message.created", payload: { content: "A-secret" } }),
        dispatcher.dispatch(tenantB, { type: "message.created", payload: { content: "B-secret" } }),
      ]);

      expect(receivedByA).toHaveLength(1);
      expect(receivedByB).toHaveLength(1);
      expect(receivedByA[0]).toMatchObject({ payload: { content: "A-secret" } });
      expect(receivedByB[0]).toMatchObject({ payload: { content: "B-secret" } });
    } finally {
      unsubscribeA();
      unsubscribeB();
    }
  });

  test("many concurrent tenants each receive only their own events", async () => {
    const tenantCount = 8;
    const tenants = Array.from({ length: tenantCount }, (_, index) => `tenant-${index}-${crypto.randomUUID()}`);
    const received = new Map<string, unknown[]>();
    const unsubscribers = tenants.map((tenantId) => {
      received.set(tenantId, []);
      return dispatcher.subscribe(tenantId, (event) => received.get(tenantId)!.push(event));
    });

    try {
      await Promise.all(
        tenants.map((tenantId) =>
          dispatcher.dispatch(tenantId, { type: "message.created", payload: { tenantId } }),
        ),
      );

      for (const tenantId of tenants) {
        expect(received.get(tenantId)).toHaveLength(1);
        expect(received.get(tenantId)![0]).toMatchObject({ payload: { tenantId } });
      }
    } finally {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    }
  });
});
