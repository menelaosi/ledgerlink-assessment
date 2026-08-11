import { describe, expect, test } from "bun:test";
import { app } from "../src/app";

describe("public API checks", () => {
  test("health endpoint returns 200", async () => {
    const response = await app(new Request("http://localhost:3001/health"));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "ok" });
  });

  test("status endpoint returns 200", async () => {
    const response = await app(new Request("http://localhost:3001/api/status"));
    expect(response.status).toBe(200);
  });

  test("CORS preflight succeeds", async () => {
    const response = await app(new Request("http://localhost:3001/api/threads", {
      method: "OPTIONS",
      headers: { origin: "http://localhost:5173" },
    }));
    expect(response.status).toBe(204);
  });
});
