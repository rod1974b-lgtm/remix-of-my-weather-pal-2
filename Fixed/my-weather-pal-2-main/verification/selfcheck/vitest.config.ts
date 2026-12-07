/**
 * verification/selfcheck/vitest.config.ts
 *
 * Vitest config for the self-check suite ONLY. The app's root vitest.config.ts targets
 * src/** tests and loads src/test-setup.ts; this suite is deliberately self-contained
 * (it defines its own localStorage/navigator/document stubs and stubs fetch), so it gets
 * its own config with:
 *   - include: verification/selfcheck/** (the root config's include would match nothing)
 *   - no setupFiles (the app's test-setup mocks would interfere)
 *   - the same @ -> src alias the app uses
 */
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "../../src"),
    },
  },
  test: {
    environment: "node", // react-dom/server needs no jsdom; the axe test builds its own JSDOM
    globals: true,
    include: ["verification/selfcheck/**/*.{test,spec}.{ts,tsx,mjs}"],
  },
});
