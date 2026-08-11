type PortalEvent = {
  type: "message.created" | "document.updated";
  payload: Record<string, unknown>;
};

type Listener = (event: PortalEvent) => void;

let currentTenantContext: string | null = null;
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
    currentTenantContext = tenantId;
    await Bun.sleep(10);
    const listeners = channels.get(currentTenantContext ?? "");
    listeners?.forEach((listener) => listener(event));
  }
}

export const dispatcher = new EventDispatcher();
