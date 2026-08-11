import { auth, type SessionUser } from "./auth";
import { config } from "./config";
import { migrate } from "./db";
import { error, json, withCors, type RequestContext } from "./http";
import { auditLogger } from "./services/audit-logger";
import { dashboardRoute } from "./routes/dashboard";
import { listDocuments, updateDocument } from "./routes/documents";
import { eventStream } from "./routes/events";
import { createMessage } from "./routes/messages";
import { listMessages, listThreads } from "./routes/threads";

migrate();

type Handler = (context: RequestContext) => Response | Promise<Response>;
type Route = { method: string; pattern: URLPattern; handler: Handler };

const routes: Route[] = [
  { method: "GET", pattern: new URLPattern({ pathname: "/api/dashboard" }), handler: dashboardRoute },
  { method: "GET", pattern: new URLPattern({ pathname: "/api/threads" }), handler: listThreads },
  { method: "GET", pattern: new URLPattern({ pathname: "/api/threads/:id/messages" }), handler: listMessages },
  { method: "POST", pattern: new URLPattern({ pathname: "/api/threads/:id/messages" }), handler: createMessage },
  { method: "GET", pattern: new URLPattern({ pathname: "/api/documents" }), handler: listDocuments },
  { method: "POST", pattern: new URLPattern({ pathname: "/api/documents/:id/:action(approve|reject)" }), handler: updateDocument },
  {
    method: "GET",
    pattern: new URLPattern({ pathname: "/api/audit-logs" }),
    handler: async ({ user, request }) => {
      if (user.role !== "staff") return error("Staff access required", 403, "FORBIDDEN");
      const limit = Number(new URL(request.url).searchParams.get("limit") ?? 100);
      return json(await auditLogger.list(user.tenantId, limit));
    },
  },
  { method: "GET", pattern: new URLPattern({ pathname: "/api/events" }), handler: eventStream },
  { method: "GET", pattern: new URLPattern({ pathname: "/api/me" }), handler: ({ user }) => json({ user }) },
];

function routeParams(match: URLPatternResult) {
  return Object.fromEntries(
    Object.entries(match.pathname.groups).map(([key, value]) => [key, value ? decodeURIComponent(value) : ""]),
  );
}

export async function app(request: Request): Promise<Response> {
  const requestOrigin = request.headers.get("origin");
  const origin = !requestOrigin || requestOrigin === config.frontendUrl
    ? config.frontendUrl
    : null;
  if (request.method === "OPTIONS") {
    return withCors(new Response(null, { status: 204 }), origin);
  }

  const url = new URL(request.url);
  if (url.pathname === "/health" || url.pathname === "/api/status") {
    return withCors(json({ status: "ok", service: "ledgerlink-api" }), origin);
  }
  if (url.pathname.startsWith("/api/auth/")) {
    return withCors(await auth.handler(request), origin);
  }

  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return withCors(error("Authentication required", 401, "UNAUTHORIZED"), origin);
    const user = session.user as SessionUser;

    for (const route of routes) {
      if (route.method !== request.method) continue;
      const match = route.pattern.exec(url);
      if (!match) continue;
      const response = await route.handler({ request, user, params: routeParams(match) });
      return withCors(response, origin);
    }
    return withCors(error("Route not found", 404, "NOT_FOUND"), origin);
  } catch (cause) {
    console.error("Request failed", cause);
    const message = cause instanceof Error ? cause.message : "Unexpected server error";
    return withCors(error(message, 500, "INTERNAL_ERROR"), origin);
  }
}
