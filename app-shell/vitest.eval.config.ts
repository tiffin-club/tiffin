import { defineConfig } from 'vitest/config';

/** The live eval of the in-app agent (tests/make.eval.ts): real model, real web. Run with npm run eval. */
export default defineConfig({
  test: { include: ['tests/**/*.eval.ts'], testTimeout: 600_000, hookTimeout: 120_000 },
});
