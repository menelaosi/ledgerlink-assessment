import { betterAuth } from "better-auth";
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
    disableSignUp: process.env.SEEDING !== "true",
  },
  user: {
    modelName: "user",
    additionalFields: {
      tenantId: { type: "string", required: true, input: true },
      role: { type: "string", required: true, input: true, defaultValue: "client" },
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
