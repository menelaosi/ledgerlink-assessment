import { APIError, betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { config } from "./config";
import { db } from "./db";
import * as schema from "./db/schema";

export const auth = betterAuth({
  baseURL: config.authUrl,
  secret: config.authSecret,
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema,
    usePlural: true,
  }),
  trustedOrigins: [config.frontendUrl],
  emailAndPassword: {
    enabled: true,
    disableSignUp: !config.allowSignUp,
  },
  user: {
    modelName: "user",
    additionalFields: {
      // input: true is required so db/seed.ts can set these at account creation.
      // Post-creation changes are blocked below (databaseHooks.user.update.before)
      // instead of via input: false, because better-auth applies that flag to both
      // create and update: it would silently force `role` back to its default value
      // and hard-reject `tenantId` on every signUpEmail call, breaking seeding.
      tenantId: { type: "string", required: true, input: true },
      role: { type: "string", required: true, input: true, defaultValue: "client" },
    },
  },
  databaseHooks: {
    user: {
      update: {
        // tenantId/role are trust-boundary fields. Without this hook, any authenticated
        // user (client or staff) could call POST /api/auth/update-user with a different
        // tenantId and/or role: "staff" and instantly gain staff access to another firm's
        // threads, messages, documents, and audit logs. This is the enforcement point for
        // that boundary. See backend/tests/auth.test.ts for the reproduction + regression test.
        before: async (data) => {
          if (data.tenantId !== undefined || data.role !== undefined) {
            throw new APIError("FORBIDDEN", {
              code: "FIELD_NOT_ALLOWED",
              message: "tenantId and role cannot be changed after account creation",
            });
          }
        },
      },
    },
  },
  session: { modelName: "session" },
  account: { modelName: "account" },
  verification: { modelName: "verification" },
});

export type SessionUser = typeof auth.$Infer.Session.user & {
  tenantId: string;
  role: "staff" | "client";
};
