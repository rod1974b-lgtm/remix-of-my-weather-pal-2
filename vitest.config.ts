// vitest.config.ts
// Drop this at the project root (next to package.json) and add:
//   devDependencies: vitest, @vitest/coverage-v8, jsdom
//   scripts: { "test": "vitest", "test:run": "vitest run --coverage" }
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    setupFiles: ["./src/test-setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      include: ["src/lib/**/*.ts"],
      exclude: [
        "src/lib/**/*.d.ts",
        "src/lib/__tests__/**",
        // i18n dictionaries are data, not logic
        "src/lib/i18n*.ts",
        "src/lib/alertTranslations.ts",
        "src/test-setup.ts",
      ],
      thresholds: {
        // Start low and ratchet up as coverage grows
        lines: 30,
        functions: 30,
        branches: 60,
      },
    },
  },
});
