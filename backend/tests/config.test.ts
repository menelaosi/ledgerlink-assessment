import { describe, expect, test } from "bun:test";
import { config } from "../src/config";

// Regression coverage for the signup-gate fix: allowSignUp must default to
// false, and must be a *live* read of process.env.ALLOW_SIGNUP (a getter),
// not a value frozen in at first import. The frozen-value version broke
// db/seed.ts, which sets ALLOW_SIGNUP=true only after config.ts has already
// been imported transitively via db/index.ts.

describe("config.allowSignUp", () => {
  test("defaults to false when ALLOW_SIGNUP is unset", () => {
    const original = process.env.ALLOW_SIGNUP;
    delete process.env.ALLOW_SIGNUP;
    try {
      expect(config.allowSignUp).toBe(false);
    } finally {
      if (original !== undefined) process.env.ALLOW_SIGNUP = original;
    }
  });

  test("reflects the current value of ALLOW_SIGNUP, not a value cached at import time", () => {
    const original = process.env.ALLOW_SIGNUP;
    try {
      process.env.ALLOW_SIGNUP = "true";
      expect(config.allowSignUp).toBe(true);
      process.env.ALLOW_SIGNUP = "false";
      expect(config.allowSignUp).toBe(false);
    } finally {
      if (original === undefined) delete process.env.ALLOW_SIGNUP;
      else process.env.ALLOW_SIGNUP = original;
    }
  });
});
