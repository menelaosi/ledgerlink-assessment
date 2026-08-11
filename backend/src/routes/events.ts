import type { RequestContext } from "../http";
import { dispatcher } from "../services/dispatcher";

const encoder = new TextEncoder();

export function eventStream({ user, request }: RequestContext) {
  let unsubscribe = () => {};
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode("event: connected\ndata: {}\n\n"));
      unsubscribe = dispatcher.subscribe(user.tenantId, (event) => {
        controller.enqueue(encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event.payload)}\n\n`));
      });
      request.signal.addEventListener("abort", () => {
        unsubscribe();
        try { controller.close(); } catch {}
      });
    },
    cancel() { unsubscribe(); },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive",
    },
  });
}
