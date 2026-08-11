export const config = {
  port: Number(process.env.PORT ?? 3001),
  databaseUrl: process.env.SQLITE_DATABASE_PATH ?? "./data/ledgerlink.db",
  authSecret:
    process.env.BETTER_AUTH_SECRET ??
    "ledgerlink-local-development-secret-2026",
  authUrl: process.env.BETTER_AUTH_URL ?? "http://localhost:3001",
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:5173",
  // Dedicated flag for "public signup is allowed", set only by db/seed.ts.
  // Previously this reused SEEDING (whose only other purpose is seeding-specific
  // logic), so an accidental SEEDING=true in a real deployment's env would have
  // silently reopened public self-service signup with a user-controlled tenantId
  // and role (see auth.ts). Defaults to false unless explicitly opted in.
  //
  // This is a getter, not a plain value: db/seed.ts sets ALLOW_SIGNUP *after*
  // config.ts has already been imported (transitively, via db/index.ts), so a
  // plain property would freeze `false` in at that first import and never see
  // the flag seed.ts sets moments later. Reading process.env lazily here keeps
  // config.ts as the single source of truth without reintroducing that ordering bug.
  get allowSignUp() {
    return process.env.ALLOW_SIGNUP === "true";
  },
};
