import js from "@eslint/js";
import globals from "globals";

export default [
  {
    // Zemp Lite is linted in its own repository; the documents are not code.
    ignores: ["dist/", "node_modules/", "**/target/", "lite/", "docs/", "test-results/"],
  },
  js.configs.recommended,
  {
    files: ["*.config.js", "tools/**/*.mjs"],
    languageOptions: {
      globals: { ...globals.node },
    },
  },
];
