type PortalEvent = {
  type: "message.created" | "document.updated";
  payload: Record<string, unknown>;
};

type Listener = (event: PortalEvent) => void;

const channels = new Map<string, Set<Listener>>();

class EventDispatcher {
  subscribe(tenantId: string, listener: Listener) {
    const listeners = channels.get(tenantId) ?? new Set<Listener>();
    listeners.add(listener);
    channels.set(tenantId, listeners);
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) channels.delete(tenantId);
    };
  }

  async dispatch(tenantId: string, event: PortalEvent) {
    // `tenantId` is a per-call parameter and must stay that way: it used to be
    // stashed in a module-level `currentTenantContext` variable and re-read after
    // this sleep, which meant a second, concurrent dispatch() for a *different*
    // tenant could overwrite it while this call was suspended, delivering one
    // firm's message content to another firm's live SSE stream. Reproduced live
    // (see backend/tests/dispatcher.test.ts) before this fix.
    await Bun.sleep(10);
    const listeners = channels.get(tenantId);
    listeners?.forEach((listener) => listener(event));
  }
}

export const dispatcher = new EventDispatcher();
