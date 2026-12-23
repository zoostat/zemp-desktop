import js from "@eslint/js";
import svelte from "eslint-plugin-svelte";
import * as espree from "espree";
import globals from "globals";
import ts from "typescript-eslint";
import svelteConfig from "./svelte.config.js";

// The rules are Zemp Lite's own (`lite/eslint.config.js`), so that the two are written alike.
// Lite itself is not linted here: it is the base, linted in its own repository and never edited.
export default ts.config(
  {
    ignores: [
      "dist/",
      "node_modules/",
      "**/target/",
      "lite/",
      "docs/",
      "test-results/",
      "playwright-report/",
      "src-tauri/gen/",
    ],
  },
  js.configs.recommended,
  ...ts.configs.strict,
  ...svelte.configs.recommended,
  {
    languageOptions: {
      globals: { ...globals.browser },
    },
  },
  {
    files: ["*.config.ts", "*.config.js", "tests/**/*.ts", "tools/**/*.mjs"],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
  {
    // A test names the element it has just counted.
    files: ["**/*.test.ts", "tests/**/*.ts"],
    rules: { "@typescript-eslint/no-non-null-assertion": "off" },
  },
  {
    // The script that speaks for a page that cannot start (`public/too-old.js`) must be read
    // by the oldest web view there is. So it is held to the JavaScript of 2009: anything newer
    // in it does not parse here, and fails the lint. In that JavaScript a fault that is caught
    // must be named, whether or not the name is used.
    files: ["public/**/*.js"],
    languageOptions: { parser: espree, ecmaVersion: 5, sourceType: "script" },
    rules: { "@typescript-eslint/no-unused-vars": ["error", { caughtErrors: "none" }] },
  },
  {
    files: ["**/*.svelte", "**/*.svelte.ts"],
    languageOptions: {
      parserOptions: {
        parser: ts.parser,
        extraFileExtensions: [".svelte"],
        svelteConfig,
      },
    },
  },
);
