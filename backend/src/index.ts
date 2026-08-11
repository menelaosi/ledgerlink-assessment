import { app } from "./app";
import { config } from "./config";

const server = Bun.serve({
  port: config.port,
  fetch: app,
  idleTimeout: 30,
});

console.log(`LedgerLink API listening on ${server.url}`);
