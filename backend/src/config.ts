export const config = {
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: process.env.SQLITE_DATABASE_PATH ?? "./data/ledgerlink.db",
  authSecret:
    process.env.BETTER_AUTH_SECRET ??
    "ledgerlink-local-development-secret-2026",
  authUrl: process.env.BETTER_AUTH_URL ?? "http://localhost:3001",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:5173",
};
