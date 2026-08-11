import type { SessionUser } from "./auth";

export type RequestContext = {
  request: Request;
  user: SessionUser;
  params: Record<string, string>;
};

export function json(data: unknown, status = 200, headers?: HeadersInit) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store", ...headers },
  });
}

export function error(message: string, status = 400, code = "BAD_REQUEST") {
  return json({ error: { code, message } }, status);
}

export async function readJson<T>(request: Request): Promise<T> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    throw new Error("Expected an application/json request body");
  }
  return request.json() as Promise<T>;
}

export function withCors(response: Response, origin: string | null) {
  const headers = new Headers(response.headers);
  if (origin) headers.set("access-control-allow-origin", origin);
  headers.set("access-control-allow-credentials", "true");
  headers.set("access-control-allow-headers", "content-type");
  headers.set("access-control-allow-methods", "GET, POST, OPTIONS");
  return new Response(response.body, { status: response.status, headers });
}
