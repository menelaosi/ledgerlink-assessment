// bun test preload (see backend/bunfig.toml). Runs before any test file's
// imports are resolved, so config.allowSignUp (backend/src/config.ts) sees
// ALLOW_SIGNUP=true regardless of which test file happens to import auth.ts
// first. Without this preload, whichever test file's static `import ... from
// "../src/app"` runs first in the shared module cache would freeze the
// disableSignUp decision for the whole test process, making test setup that
// needs to create fixture accounts order-dependent and flaky.
process.env.ALLOW_SIGNUP = "true";
