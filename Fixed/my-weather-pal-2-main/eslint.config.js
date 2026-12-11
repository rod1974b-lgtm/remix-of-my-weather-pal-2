import js from "@eslint/js";
import eslintPluginPrettier from "eslint-plugin-prettier/recommended";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  // verification\out\ is JavaScript this repo EMITS (tsc output the harnesses import).
  // Linting generated files produced 31,259 prettier errors here and in the copy CI
  // checks out, none of them in code anyone wrote; the harness would then drown any
  // real finding. Same reason "dist" is already ignored.
  // verification\pwa\negative-control\ is EXCLUDED for the opposite reason: it is
  // deliberately the old broken worker (single quotes, cache.addAll) kept as a
  // known-bad sample. Linting it would push someone to "fix" the very defect the
  // harness exists to catch.
  {
    ignores: [
      "dist",
      ".output",
      ".vinxi",
      "verification/out",
      ".axeprobe*.mjs",
      "verification/pwa/negative-control",
    ],
  },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "server-only",
              message:
                "TanStack Start does not use the Next.js `server-only` package. Rename the module to `*.server.ts` or mark it with `@tanstack/react-start/server-only`.",
            },
          ],
        },
      ],
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  eslintPluginPrettier,
);
